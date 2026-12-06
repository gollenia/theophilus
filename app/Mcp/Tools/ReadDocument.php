<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Models\Article;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\Gate;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('read_document')]
#[Description('Read a document the signed-in user may view. Content is returned as paginated Plate blocks.')]
#[IsReadOnly]
#[IsOpenWorld(false)]
class ReadDocument extends Tool
{
    public function handle(Request $request, Access $access): Response
    {
        $data = $request->validate(['document_id' => ['required', 'integer', 'min:1'], 'offset' => ['sometimes', 'integer', 'min:0', 'max:100000']]);
        $user = $access->user($request);
        $article = Article::query()->whereKey($data['document_id'])->first();
        if (! $user || ! $article || ! $article->workspace()->where('mcp_read_enabled', true)->exists() || Gate::forUser($user)->denies('view', $article)) {
            return Response::error('Document not found or access denied.');
        }
        $document = $article->document()->first();
        $content = $document === null ? [] : ($document->getAttribute('content') ?? []);
        if (! is_array($content)) {
            return Response::error('Document content is invalid.');
        }
        $offset = (int) ($data['offset'] ?? 0);
        $blocks = array_slice($content, $offset, 50);

        return Response::json([
            'id' => $article->id, 'title' => $article->title, 'workspace_id' => $article->workspace_id,
            'content_version' => $document === null ? 1 : $document->getAttribute('content_version'),
            'blocks' => $blocks, 'next_offset' => $offset + count($blocks) < count($content) ? $offset + count($blocks) : null,
        ]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'document_id' => $schema->integer()->min(1)->required()->description('Document ID.'),
            'offset' => $schema->integer()->min(0)->max(100000)->default(0)->description('Block offset for paginated content.'),
        ];
    }
}
