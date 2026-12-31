<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Models\Idea;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Database\Eloquent\Builder;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('list_ideas')]
#[Description('List or search personal ideas. Returns up to 50 results per page.')]
#[IsReadOnly]
#[IsOpenWorld(false)]
class ListIdeas extends Tool
{
    public function handle(Request $request, Access $access): Response
    {
        $user = $access->user($request);
        if (! $user?->mcp_ideas_read) {
            return Response::error('Access denied. Check personal permissions in Settings > MCP.');
        }
        $data = $request->validate([
            'query' => ['sometimes', 'string', 'max:255'],
            'page' => ['sometimes', 'integer', 'min:1', 'max:10000'],
        ]);
        $page = (int) ($data['page'] ?? 1);
        $query = Idea::query()->where('user_id', $user->id);
        $term = trim($data['query'] ?? '');
        if ($term !== '') {
            $pattern = '%'.$term.'%';
            $query->where(function (Builder $search) use ($pattern): void {
                $search->whereLike('title', $pattern)->orWhereLike('plain_text', $pattern);
            });
        }
        $query->select(['id', 'title', 'has_audio', 'updated_at']);
        $rows = $query->latest('updated_at')->orderByDesc('id')->simplePaginate(50, ['*'], 'page', $page);

        return Response::json(['ideas' => $rows->items(), 'next_page' => $rows->hasMorePages() ? $page + 1 : null]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'query' => $schema->string()->max(255)->description('Search titles and text.'),
            'page' => $schema->integer()->min(1)->max(10000)->default(1),
        ];
    }
}
