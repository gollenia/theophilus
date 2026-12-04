<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Database\Eloquent\Builder;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('search_documents')]
#[Description('Search document titles and indexed text in a workspace the signed-in user belongs to.')]
#[IsReadOnly]
#[IsOpenWorld(false)]
class SearchDocuments extends Tool
{
    public function handle(Request $request, Access $access): Response
    {
        $data = $request->validate(['workspace_id' => ['required', 'integer', 'min:1'], 'query' => ['required', 'string', 'min:2', 'max:200'], 'page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        $user = $access->user($request);
        $workspace = $user ? $access->workspace($user, (int) $data['workspace_id']) : null;
        if (! $workspace) {
            return Response::error('Workspace not found or access denied.');
        }
        $page = (int) ($data['page'] ?? 1);
        $term = '%'.$data['query'].'%';
        $rows = $workspace->articles()->where('is_template', false)->where(function (Builder $query) use ($term): void {
            $query->whereLike('title', $term)->orWhereHas('searchSegments', fn (Builder $segment) => $segment->whereLike('plain_text', $term));
        })->orderBy('id')->simplePaginate(50, ['id', 'title', 'updated_at'], 'page', $page);

        return Response::json(['documents' => $rows->items(), 'next_page' => $rows->hasMorePages() ? $page + 1 : null]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'workspace_id' => $schema->integer()->min(1)->required()->description('Workspace ID from list_workspaces.'),
            'query' => $schema->string()->min(2)->max(200)->required()->description('Text to search in titles and document content.'),
            'page' => $schema->integer()->min(1)->max(10000)->default(1)->description('Page number.'),
        ];
    }
}
