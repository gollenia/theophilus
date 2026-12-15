<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Mcp\Support\MarkdownToPlate;
use App\Models\Article;
use App\Models\InboxItem;
use App\Models\Workspace;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Str;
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
    public function handle(Request $request, Access $access, MarkdownToPlate $markdown): Response
    {
        $data = $request->validate([
            'document_id' => ['required', 'integer', 'min:1'],
            'content_version' => ['required', 'integer', 'min:1'],
            'operation' => ['required', 'in:append,replace'],
            'text' => ['present', 'string', 'max:50000'],
            'format' => ['sometimes', 'in:plain,markdown'],
            'find' => ['required_if:operation,replace', 'string', 'min:1', 'max:5000'],
        ]);
        $user = $access->user($request);
        $article = Article::query()->whereKey($data['document_id'])->where('is_template', false)->first();
        if (! $user || ! $article) {
            return Response::error('Document not found or access denied.');
        }

        return DB::transaction(function () use ($data, $user, $article, $access, $markdown): Response {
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
                    $newBlocks = ($data['format'] ?? 'plain') === 'markdown'
                        ? $markdown->convert($data['text'])
                        : array_map(fn (string $line): array => ['id' => (string) Str::uuid(), 'type' => 'p', 'children' => [['text' => $line]]], preg_split('/\R/u', $data['text']) ?: [$data['text']]);
                } catch (InvalidArgumentException $exception) {
                    return Response::error($exception->getMessage());
                }
                array_push($blocks, ...$newBlocks);
            } else {
                if (($data['format'] ?? 'plain') !== 'plain') {
                    return Response::error('Markdown is supported only when appending.');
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
                'payload' => ['title' => $article->title, 'base_version' => $version, 'before' => $originalBlocks, 'content' => $blocks],
            ]);

            return Response::json(['proposal_id' => $proposal->id, 'document_id' => $article->id, 'status' => 'pending_approval', 'content_version' => $version]);
        });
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
            'operation' => $schema->string()->enum(['append', 'replace'])->required(),
            'text' => $schema->string()->max(50000)->required()->description('Text to append or replacement text.'),
            'format' => $schema->string()->enum(['plain', 'markdown'])->default('plain')->description('Use markdown to convert appended Markdown into document blocks. Mermaid diagrams use fenced code blocks with the mermaid language.'),
            'find' => $schema->string()->min(1)->max(5000)->description('Exact existing text to replace, required for replace.'),
        ];
    }
}
