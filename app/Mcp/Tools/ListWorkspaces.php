<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Models\Workspace;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('list_workspaces')]
#[Description('List workspaces the signed-in user belongs to. Results are paginated.')]
#[IsReadOnly]
#[IsOpenWorld(false)]
class ListWorkspaces extends Tool
{
    public function handle(Request $request, Access $access): Response
    {
        $data = $request->validate(['page' => ['sometimes', 'integer', 'min:1', 'max:10000']]);
        $user = $access->user($request);
        if (! $user) {
            return Response::error('Access denied.');
        }
        $page = (int) ($data['page'] ?? 1);
        $rows = $user->workspaces()->where('workspaces.mcp_read_enabled', true)->orderBy('workspaces.id')->simplePaginate(50, ['workspaces.id', 'name', 'slug'], 'page', $page);

        return Response::json([
            'workspaces' => array_map(fn (Workspace $workspace) => $workspace->only(['id', 'name', 'slug']), $rows->items()),
            'next_page' => $rows->hasMorePages() ? $page + 1 : null,
        ]);
    }

    public function schema(JsonSchema $schema): array
    {
        return ['page' => $schema->integer()->min(1)->max(10000)->default(1)->description('Page number.')];
    }
}
