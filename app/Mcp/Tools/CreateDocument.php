<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Mcp\Support\MarkdownToPlate;
use App\Models\Article;
use App\Models\Workspace;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\DB;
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

#[Name('create_document')]
#[Description('Create a document in a workspace as the signed-in user. Optionally provide plain text or Markdown and place it under an existing document.')]
#[IsReadOnly(false)]
#[IsDestructive(false)]
#[IsOpenWorld(false)]
class CreateDocument extends Tool
{
    public function handle(Request $request, Access $access, MarkdownToPlate $markdown): Response
    {
        $data = $request->validate([
            'workspace_id' => ['required', 'integer', 'min:1'],
            'title' => ['required', 'string', 'max:255'],
            'text' => ['sometimes', 'nullable', 'string', 'max:50000'],
            'format' => ['sometimes', 'in:plain,markdown'],
            'parent_document_id' => ['sometimes', 'nullable', 'integer', 'min:1'],
        ]);
        $user = $access->user($request);
        if (! $user) {
            return Response::error('Workspace not found or access denied.');
        }

        return DB::transaction(function () use ($data, $user, $access, $markdown): Response {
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
                $blocks = ($data['format'] ?? 'plain') === 'markdown'
                    ? $markdown->convert($text)
                    : ($text === '' ? [] : array_map(fn (string $line): array => ['id' => (string) Str::uuid(), 'type' => 'p', 'children' => [['text' => $line]]], preg_split('/\R/u', $text) ?: [$text]));
            } catch (InvalidArgumentException $exception) {
                return Response::error($exception->getMessage());
            }
            $article = new Article(['title' => $data['title']]);
            $article->forceFill(['created_by' => $user->id, 'updated_by' => $user->id]);
            $workspace->articles()->save($article);
            $document = $article->document()->create(['content' => $blocks, 'content_version' => 1]);
            $workspace->navigationNodes()->create([
                'navigable_type' => Article::class,
                'navigable_id' => $article->id,
                'parent_id' => $parentId,
                'position' => $workspace->navigationNodes()->where('parent_id', $parentId)->count(),
            ]);

            return Response::json(['id' => $article->id, 'title' => $article->title, 'workspace_id' => $workspace->id, 'content_version' => $document->content_version]);
        });
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'workspace_id' => $schema->integer()->min(1)->required()->description('Workspace ID from list_workspaces.'),
            'title' => $schema->string()->min(1)->max(255)->required()->description('Title of the new document.'),
            'text' => $schema->string()->max(50000)->description('Optional text or Markdown, depending on format.'),
            'format' => $schema->string()->enum(['plain', 'markdown'])->default('plain')->description('Use markdown to convert Markdown into document blocks.'),
            'parent_document_id' => $schema->integer()->min(1)->description('Optional parent document ID in the same workspace.'),
        ];
    }
}
