<?php

namespace App\Events;

use Illuminate\Broadcasting\PrivateChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Contracts\Broadcasting\ShouldRescue;
use Illuminate\Contracts\Events\ShouldDispatchAfterCommit;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Support\Facades\DB;

class SidebarChanged implements ShouldBroadcast, ShouldDispatchAfterCommit, ShouldRescue
{
    use Dispatchable;

    public function __construct(private ?int $userId = null, private ?int $workspaceId = null) {}

    /** @return array<int,PrivateChannel> */
    public function broadcastOn(): array
    {
        $ids = $this->userId ? [$this->userId] : DB::table('workspace_user')->where('workspace_id', $this->workspaceId)->pluck('user_id')->all();

        return array_map(fn ($id) => new PrivateChannel('App.Models.User.'.$id), $ids);
    }

    /** @return array<string,never> */
    public function broadcastWith(): array
    {
        return [];
    }
}
