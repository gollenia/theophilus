<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Mcp\Support\InteractiveSpecValidator;
use App\Mcp\Support\LucideIcons;
use App\Mcp\Support\MarkdownToPlate;
use App\Mcp\Support\NativePlateBlocks;
use App\Models\InboxItem;
use App\Models\Workspace;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\DB;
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

#[Name('create_document')]
#[Description('Propose a new document for the signed-in user to approve in their inbox. It is not created until approved.')]
#[IsReadOnly(false)]
#[IsDestructive(false)]
#[IsOpenWorld(false)]
class CreateDocument extends Tool
{
    public function handle(Request $request, Access $access, MarkdownToPlate $markdown, InteractiveSpecValidator $interactive, LucideIcons $icons, NativePlateBlocks $native): Response
    {
        $data = $request->validate([
            'workspace_id' => ['required', 'integer', 'min:1'],
            'title' => ['required', 'string', 'max:255'],
            'icon' => ['sometimes', 'required', 'string', Rule::in($icons->names())],
            'text' => ['sometimes', 'nullable', 'string', 'max:50000'],
            'blocks' => ['sometimes', 'array', 'list', 'max:1000'],
            'format' => ['sometimes', 'in:plain,markdown,interactive,latex'],
            'parent_document_id' => ['sometimes', 'nullable', 'integer', 'min:1'],
        ]);
        $user = $access->user($request);
        if (! $user) {
            return Response::error('Workspace not found or access denied.');
        }

        return DB::transaction(function () use ($data, $user, $access, $markdown, $interactive, $native): Response {
            $workspace = Workspace::query()->whereKey($data['workspace_id'])->lockForUpdate()->first();
            if (! $workspace || ! $access->canWriteWorkspace($user, $workspace)) {
                return Response::error('Workspace not found or access denied.');
            }
            $parentId = null;
            if (isset($data['parent_document_id'])) {
                $parent = $workspace->articles()->where('is_template', false)->whereKey($data['parent_document_id'])->first();
                $parentNode = $parent?->navigationNode()->first();
                if (! $parentNode) {
                    return Response::error('Parent document not found or access denied.');
                }
                $parentId = $parentNode->id;
            }
            $text = $data['text'] ?? '';
            try {
                if (array_key_exists('blocks', $data) && (array_key_exists('text', $data) || isset($data['format']))) {
                    return Response::error('Supply either blocks or text and format, not both.');
                }
                $format = $data['format'] ?? ($markdown->hasExplicitStructure($text) ? 'markdown' : 'plain');
                $blocks = array_key_exists('blocks', $data) ? $native->normalize($data['blocks']) : ($format === 'latex'
                    ? [$markdown->equation($text)]
                    : ($format === 'interactive'
                    ? [$interactive->block($text)]
                    : ($format === 'markdown'
                    ? $markdown->convert($text)
                    : ($text === '' ? [] : array_map(fn (string $line): array => ['id' => (string) Str::uuid(), 'type' => 'p', 'children' => [['text' => $line]]], preg_split('/\R/u', $text) ?: [$text])))));
                if (array_key_exists('blocks', $data)) {
                    $native->validateReferences($blocks, [], $workspace, $user);
                }
            } catch (InvalidArgumentException $exception) {
                return Response::error($exception->getMessage());
            }
            $proposal = InboxItem::query()->create([
                'recipient_id' => $user->id,
                'workspace_id' => $workspace->id,
                'type' => 'mcp_create',
                'title' => $data['title'],
                'payload' => ['title' => $data['title'], 'content' => $blocks, 'parent_node_id' => $parentId, ...array_key_exists('blocks', $data) ? ['native_blocks' => true] : [], ...isset($data['icon']) ? ['icon' => $data['icon']] : []],
            ]);

            $warnings = array_key_exists('blocks', $data) && $markdown->hasMarkdownInTextNodes($data['blocks'])
                ? ['Some paragraph text appears to contain Markdown fences or math. Structured blocks are preserved literally; use native code_block, mermaid, equation or inline_equation nodes, or use text with format markdown.'] : [];

            return Response::json(['proposal_id' => $proposal->id, 'status' => 'pending_approval', 'title' => $data['title'], 'workspace_id' => $workspace->id, ...$warnings === [] ? [] : ['warnings' => $warnings]]);
        });
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'workspace_id' => $schema->integer()->min(1)->required()->description('Workspace ID from list_workspaces.'),
            'title' => $schema->string()->min(1)->max(255)->required()->description('Title of the new document.'),
            'icon' => $schema->string()->max(255)->description('Optional Lucide icon name in PascalCase, for example BookOpen, Church or FileText. Must be an icon available in lucide-react.'),
            'text' => $schema->string()->max(50000)->description('Optional text or Markdown, depending on format.'),
            'blocks' => $schema->array()->max(1000)->items($schema->object())->description('Native Plate block objects, instead of text and format. Each needs type and non-empty children; root IDs are generated if omitted. Example: [{"type":"h1","children":[{"text":"Title"}]},{"type":"mermaid","source":"graph LR; A-->B","children":[{"text":""}]}]. Supports nested nodes and native block properties. Interactive specs use the same validation as format interactive; call get_interactive_catalog.'),
            'format' => $schema->string()->enum(['plain', 'markdown', 'interactive', 'latex'])->description('For Markdown with code, mermaid, latex or chemistry fences, $$ display formulas or $ inline formulas, use markdown. Explicit plain preserves text literally. If omitted, complete fences and formulas are detected automatically. Use interactive for a json-render spec; call get_interactive_catalog. Use latex for one formula; chemistry supports \\ce{H2O}.'),
            'parent_document_id' => $schema->integer()->min(1)->description('Optional parent document ID in the same workspace.'),
        ];
    }
}
