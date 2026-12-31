<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Models\Idea;
use App\Services\IdeaContent;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Support\Facades\DB;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsDestructive;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('create_idea')]
#[Description('Immediately save a personal idea as plain text. The first line becomes the title. No inbox approval.')]
#[IsReadOnly(false)]
#[IsDestructive(false)]
#[IsOpenWorld(false)]
class CreateIdea extends Tool
{
    public function handle(Request $request, Access $access, IdeaContent $content): Response
    {
        $user = $access->user($request);
        if (! $user?->mcp_ideas_create) {
            return Response::error('Access denied. Check personal permissions in Settings > MCP.');
        }
        $data = $request->validate(['text' => ['required', 'string', 'max:50000']]);
        $lines = preg_split('/\R/u', trim($data['text'])) ?: [];
        if (count($lines) > 5000) {
            return Response::error('An idea can contain at most 5000 lines.');
        }
        $blocks = array_map(fn (string $line): array => ['type' => 'p', 'children' => [['text' => $line]]], $lines);
        $idea = DB::transaction(function () use ($user, $blocks, $content): Idea {
            $idea = Idea::query()->create(['user_id' => $user->id, 'plain_text' => '', 'content' => []])->refresh();
            $content->save($idea, $blocks);

            return $idea;
        });

        return Response::json(['idea_id' => $idea->id, 'title' => $idea->title, 'status' => 'created']);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'text' => $schema->string()->max(50000)->required()->description('Plain text, up to 5000 lines.'),
        ];
    }
}
