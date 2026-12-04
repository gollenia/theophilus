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
        return $user->workspaces()->whereKey($id)->first();
    }
}
