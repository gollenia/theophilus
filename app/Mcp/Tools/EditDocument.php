<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Mcp\Support\InteractiveSpecValidator;
use App\Mcp\Support\LucideIcons;
use App\Mcp\Support\MarkdownToPlate;
use App\Mcp\Support\NativePlateBlocks;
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
    public function handle(Request $request, Access $access, MarkdownToPlate $markdown, InteractiveSpecValidator $interactive, LucideIcons $icons, NativePlateBlocks $native): Response
    {
        $data = $request->validate([
            'document_id' => ['required', 'integer', 'min:1'],
            'content_version' => ['required', 'integer', 'min:1'],
            'operation' => ['required', 'in:append,replace,replace_blocks,replace_interactive,set_icon'],
            'text' => ['sometimes', 'string', 'max:50000'],
            'blocks' => ['sometimes', 'array', 'list', 'max:1000'],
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

        return DB::transaction(function () use ($data, $user, $article, $access, $markdown, $interactive, $native): Response {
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
            $hasNativeBlocks = array_key_exists('blocks', $data);
            if ($hasNativeBlocks && (! in_array($data['operation'], ['append', 'replace_blocks'], true) || array_key_exists('text', $data) || isset($data['format']))) {
                return Response::error('Blocks are supported only with append or replace_blocks, without text or format.');
            }
            if ($data['operation'] === 'replace_blocks' && ! $hasNativeBlocks) {
                return Response::error('The replace_blocks operation requires blocks.');
            }
            if (in_array($data['operation'], ['append', 'replace', 'replace_interactive'], true) && ! $hasNativeBlocks && ! array_key_exists('text', $data)) {
                return Response::error('This operation requires text.');
            }
            if ($hasNativeBlocks) {
                try {
                    $newBlocks = $native->normalize($data['blocks']);
                    if ($data['operation'] === 'append' && $newBlocks === []) {
                        return Response::error('Blocks to append must not be empty.');
                    }
                    if ($data['operation'] === 'append') {
                        $native->assertNoIdCollisions($originalBlocks, $newBlocks);
                    }
                    $blocks = $data['operation'] === 'append' ? [...$blocks, ...$newBlocks] : $newBlocks;
                    $native->validateReferences($blocks, $originalBlocks, $workspace, $user);
                } catch (InvalidArgumentException $exception) {
                    return Response::error($exception->getMessage());
                }
            }
            if ($data['operation'] === 'append' && ! $hasNativeBlocks) {
                if ($data['text'] === '') {
                    return Response::error('Text to append must not be empty.');
                }
                try {
                    $format = $data['format'] ?? ($markdown->hasExplicitStructure($data['text']) ? 'markdown' : 'plain');
                    $newBlocks = $format === 'latex'
                        ? [$markdown->equation($data['text'])]
                        : ($format === 'interactive'
                        ? [$interactive->block($data['text'])]
                        : ($format === 'markdown'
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
                'payload' => ['title' => $article->title, 'base_version' => $version, 'before' => $originalBlocks, 'content' => $blocks, ...$hasNativeBlocks ? ['native_blocks' => true] : [], ...isset($data['icon']) ? ['icon' => $data['icon'], 'before_icon' => $article->only(['icon', 'icon_type', 'icon_path'])] : []],
            ]);

            $warnings = $hasNativeBlocks && $markdown->hasMarkdownInTextNodes($data['blocks'])
                ? ['Some paragraph text appears to contain Markdown fences or math. Structured blocks are preserved literally; use native code_block, mermaid, equation or inline_equation nodes, or append text with format markdown.'] : [];

            return Response::json(['proposal_id' => $proposal->id, 'document_id' => $article->id, 'status' => 'pending_approval', 'content_version' => $version, ...$warnings === [] ? [] : ['warnings' => $warnings]]);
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
            'operation' => $schema->string()->enum(['append', 'replace', 'replace_blocks', 'replace_interactive', 'set_icon'])->required()->description('append adds blocks or text; replace_blocks replaces the whole document with blocks; replace changes matching text; replace_interactive updates one interactive spec.'),
            'text' => $schema->string()->max(50000)->description('Text to append, replacement text or JSON spec. Do not combine with blocks.'),
            'blocks' => $schema->array()->max(1000)->items($schema->object())->description('Native Plate block objects for append or replace_blocks, instead of text and format. Each needs type and non-empty children; root IDs are generated if omitted. Preserve IDs from read_document when replacing existing blocks. Example: [{"type":"h1","children":[{"text":"Title"}]},{"type":"mermaid","source":"graph LR; A-->B","children":[{"text":""}]}]. An empty array with replace_blocks clears the document. Interactive specs use the same validation as format interactive; call get_interactive_catalog.'),
            'icon' => $schema->string()->max(255)->description('Optional Lucide icon name in PascalCase, for example BookOpen, Church or FileText. Required for set_icon.'),
            'format' => $schema->string()->enum(['plain', 'markdown', 'interactive', 'latex'])->description('For appended Markdown with code, mermaid, latex or chemistry fences, $$ display formulas or $ inline formulas, use markdown. Explicit plain preserves text literally. If omitted, complete fences and formulas are detected automatically. Use interactive for a json-render spec; call get_interactive_catalog. Use latex for one formula; chemistry supports \\ce{H2O}. Text replacement stays plain.'),
            'find' => $schema->string()->min(1)->max(5000)->description('Exact existing text to replace, required for replace.'),
            'block_id' => $schema->string()->min(1)->max(255)->description('Existing interactive block ID, required for replace_interactive. Supply the complete new spec as text.'),
        ];
    }
}
