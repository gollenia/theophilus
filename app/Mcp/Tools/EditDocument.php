<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Mcp\Support\InteractiveSpecValidator;
use App\Mcp\Support\LucideIcons;
use App\Mcp\Support\MarkdownToPlate;
use App\Models\Article;
use App\Models\InboxItem;
use App\Models\Workspace;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use InvalidArgumentException;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsDestructive;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('edit_document')]
#[Description('Propose a document edit for approval in the inbox. Read the document first and supply its content_version. Changes are not published until approved.')]
#[IsReadOnly(false)]
#[IsDestructive(true)]
#[IsOpenWorld(false)]
class EditDocument extends Tool
{
    public function handle(Request $request, Access $access, MarkdownToPlate $markdown, InteractiveSpecValidator $interactive, LucideIcons $icons): Response
    {
        $data = $request->validate([
            'document_id' => ['required', 'integer', 'min:1'],
            'content_version' => ['required', 'integer', 'min:1'],
            'operation' => ['required', 'in:append,replace,replace_interactive,set_icon'],
            'text' => ['present_unless:operation,set_icon', 'string', 'max:50000'],
            'icon' => ['required_if:operation,set_icon', 'string', Rule::in($icons->names())],
            'format' => ['sometimes', 'in:plain,markdown,interactive,latex'],
            'find' => ['required_if:operation,replace', 'string', 'min:1', 'max:5000'],
            'block_id' => ['required_if:operation,replace_interactive', 'string', 'min:1', 'max:255'],
        ]);
        $user = $access->user($request);
        $article = Article::query()->whereKey($data['document_id'])->where('is_template', false)->first();
        if (! $user || ! $article) {
            return Response::error('Document not found or access denied.');
        }

        return DB::transaction(function () use ($data, $user, $article, $access, $markdown, $interactive): Response {
            $workspace = Workspace::query()->whereKey($article->workspace_id)->lockForUpdate()->first();
            $article = Article::query()->whereKey($article->id)->where('is_template', false)->lockForUpdate()->first();
            if (! $workspace || ! $article || ! $access->canWriteDocument($user, $workspace) || Gate::forUser($user)->denies('update', $article)) {
                return Response::error('Document not found or access denied.');
            }
            $document = $article->document()->lockForUpdate()->first();
            $version = $document === null ? 1 : $document->getAttribute('content_version');
            if ($version !== (int) $data['content_version']) {
                return Response::error('Document changed since it was read. Read it again before editing.');
            }
            $blocks = $document === null ? [] : ($document->getAttribute('content') ?? []);
            if (! is_array($blocks)) {
                return Response::error('Document content is invalid.');
            }
            $originalBlocks = $blocks;
            if ($data['operation'] === 'append') {
                if ($data['text'] === '') {
                    return Response::error('Text to append must not be empty.');
                }
                try {
                    $newBlocks = ($data['format'] ?? 'plain') === 'latex'
                        ? [$markdown->equation($data['text'])]
                        : (($data['format'] ?? 'plain') === 'interactive'
                        ? [$interactive->block($data['text'])]
                        : (($data['format'] ?? 'plain') === 'markdown'
                        ? $markdown->convert($data['text'])
                        : array_map(fn (string $line): array => ['id' => (string) Str::uuid(), 'type' => 'p', 'children' => [['text' => $line]]], preg_split('/\R/u', $data['text']) ?: [$data['text']])));
                } catch (InvalidArgumentException $exception) {
                    return Response::error($exception->getMessage());
                }
                array_push($blocks, ...$newBlocks);
            } elseif ($data['operation'] === 'replace_interactive') {
                try {
                    $replacement = $interactive->block($data['text']);
                } catch (InvalidArgumentException $exception) {
                    return Response::error($exception->getMessage());
                }
                $count = 0;
                $blocks = $this->replaceInteractive($blocks, $data['block_id'], $replacement, $count);
                if ($count !== 1) {
                    return Response::error('Interactive block not found or block ID is ambiguous.');
                }
            } elseif ($data['operation'] === 'replace') {
                if (($data['format'] ?? 'plain') !== 'plain') {
                    return Response::error('Markdown, interactive and LaTeX formats are supported only when appending.');
                }
                $count = $this->countMatches($blocks, $data['find']);
                if ($count !== 1) {
                    return Response::error('The exact text must occur once within a single text segment. No changes were made.');
                }
                $blocks = $this->replaceText($blocks, $data['find'], $data['text']);
            }
            $proposal = InboxItem::query()->create([
                'recipient_id' => $user->id,
                'workspace_id' => $workspace->id,
                'article_id' => $article->id,
                'type' => 'mcp_edit',
                'title' => $article->title,
                'payload' => ['title' => $article->title, 'base_version' => $version, 'before' => $originalBlocks, 'content' => $blocks, ...isset($data['icon']) ? ['icon' => $data['icon'], 'before_icon' => $article->only(['icon', 'icon_type', 'icon_path'])] : []],
            ]);

            return Response::json(['proposal_id' => $proposal->id, 'document_id' => $article->id, 'status' => 'pending_approval', 'content_version' => $version]);
        });
    }

    /**
     * @param  array<mixed>  $nodes
     * @param  array<string, mixed>  $replacement
     * @return array<mixed>
     */
    private function replaceInteractive(array $nodes, string $id, array $replacement, int &$count): array
    {
        foreach ($nodes as &$node) {
            if (! is_array($node)) {
                continue;
            }
            if (($node['id'] ?? null) === $id) {
                $count++;
                if (($node['type'] ?? null) !== 'interactive') {
                    $count++;
                } else {
                    $node['spec'] = $replacement['spec'];
                    $node['schemaVersion'] = $replacement['schemaVersion'];
                }
            }
            if (is_array($node['children'] ?? null)) {
                $node['children'] = $this->replaceInteractive($node['children'], $id, $replacement, $count);
            }
        }

        return $nodes;
    }

    /** @param array<mixed> $nodes */
    private function countMatches(array $nodes, string $find): int
    {
        $count = 0;
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (is_string($node['text'] ?? null)) {
                $count += substr_count($node['text'], $find);
            }
            if (is_array($node['children'] ?? null)) {
                $count += $this->countMatches($node['children'], $find);
            }
        }

        return $count;
    }

    /** @param array<mixed> $nodes
     * @return array<mixed>
     */
    private function replaceText(array $nodes, string $find, string $replacement): array
    {
        foreach ($nodes as &$node) {
            if (! is_array($node)) {
                continue;
            }
            if (is_string($node['text'] ?? null)) {
                $node['text'] = str_replace($find, $replacement, $node['text']);
            }
            if (is_array($node['children'] ?? null)) {
                $node['children'] = $this->replaceText($node['children'], $find, $replacement);
            }
        }

        return $nodes;
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'document_id' => $schema->integer()->min(1)->required()->description('Document ID.'),
            'content_version' => $schema->integer()->min(1)->required()->description('Version from read_document.'),
            'operation' => $schema->string()->enum(['append', 'replace', 'replace_interactive', 'set_icon'])->required(),
            'text' => $schema->string()->max(50000)->description('Text to append, replacement text or JSON spec. Required except for set_icon.'),
            'icon' => $schema->string()->max(255)->description('Optional Lucide icon name in PascalCase, for example BookOpen, Church or FileText. Required for set_icon.'),
            'format' => $schema->string()->enum(['plain', 'markdown', 'interactive', 'latex'])->default('plain')->description('Use markdown to convert appended Markdown into document blocks. Use interactive for a json-render spec, or an interactive fenced block inside Markdown. Call get_interactive_catalog first. Use latex for a formula block or a latex, tex, math or chemistry fenced block in Markdown. Chemistry supports KaTeX mhchem commands, e.g. \\ce{H2O} and \\pu{25 kJ/mol}. Mermaid diagrams use mermaid fences.'),
            'find' => $schema->string()->min(1)->max(5000)->description('Exact existing text to replace, required for replace.'),
            'block_id' => $schema->string()->min(1)->max(255)->description('Existing interactive block ID, required for replace_interactive. Supply the complete new spec as text.'),
        ];
    }
}
