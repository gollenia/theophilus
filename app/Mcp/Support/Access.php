<?php

namespace App\Mcp\Support;

use App\Models\OAuthUser;
use App\Models\User;
use App\Models\Workspace;
use Laravel\Mcp\Request;

class Access
{
    public function user(Request $request): ?User
    {
        $principal = $request->user();
        if (! $principal instanceof OAuthUser || ! $principal->is_active) {
            return null;
        }

        return User::query()->whereKey($principal->getAuthIdentifier())->where('is_active', true)->first();
    }

    public function workspace(User $user, int $id): ?Workspace
    {
        return $user->workspaces()->where('workspaces.mcp_read_enabled', true)->whereKey($id)->first();
    }

    public function canWriteDocument(User $user, Workspace $workspace): bool
    {
        return $user->is_active && $workspace->mcp_read_enabled && $workspace->mcp_write_enabled;
    }

    public function canWriteWorkspace(User $user, Workspace $workspace): bool
    {
        return $this->canWriteDocument($user, $workspace)
            && $user->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists();
    }
}
