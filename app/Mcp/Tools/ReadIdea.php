<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\Access;
use App\Models\Idea;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsOpenWorld;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('read_idea')]
#[Description('Read the text of one personal idea by UUID. Audio files are excluded.')]
#[IsReadOnly]
#[IsOpenWorld(false)]
class ReadIdea extends Tool
{
    public function handle(Request $request, Access $access): Response
    {
        $user = $access->user($request);
        if (! $user?->mcp_ideas_read) {
            return Response::error('Access denied. Check personal permissions in Settings > MCP.');
        }
        $data = $request->validate(['idea_id' => ['required', 'uuid']]);
        $idea = Idea::query()->where('user_id', $user->id)->whereKey($data['idea_id'])->first();
        if (! $idea) {
            return Response::error('Idea not found.');
        }

        return Response::json(['id' => $idea->id, 'title' => $idea->title, 'text' => $idea->plain_text, 'has_audio' => $idea->has_audio]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'idea_id' => $schema->string()->required(),
        ];
    }
}
