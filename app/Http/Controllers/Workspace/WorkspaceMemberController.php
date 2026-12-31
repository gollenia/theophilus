<?php

namespace App\Http\Controllers\Workspace;

use App\Events\SidebarChanged;
use App\Http\Controllers\Controller;
use App\Models\InboxItem;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceMembership;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class WorkspaceMemberController extends Controller
{
    private function authorizeOwner(Request $request, Workspace $workspace): void
    {
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivot('role', 'owner')->exists(), 403);
    }

    public function index(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeOwner($request, $workspace);

        return response()->json([
            'users' => User::query()->where('is_active', true)->orderBy('name')->get(['id', 'name', 'email']),
            'members' => $workspace->memberships()->with('user:id,name,email')->get()->sortBy('user.name')->values()->map(fn (WorkspaceMembership $membership) => [
                'id' => $membership->user->id, 'name' => $membership->user->name, 'email' => $membership->user->email, 'role' => $membership->role,
            ]),
        ]);
    }

    public function store(Request $request, Workspace $workspace): JsonResponse
    {
        $this->authorizeOwner($request, $workspace);
        $data = $request->validate([
            'user_id' => ['required', 'integer', Rule::exists('users', 'id')->where('is_active', true)],
            'role' => ['required', Rule::in(['viewer', 'editor'])],
        ]);
        DB::transaction(function () use ($workspace, $data, $request): void {
            Workspace::query()->whereKey($workspace->id)->lockForUpdate()->firstOrFail();
            if ($workspace->members()->whereKey($data['user_id'])->exists()) {
                throw ValidationException::withMessages(['user_id' => 'Dieser Nutzer ist bereits Mitglied.']);
            }
            $workspace->members()->attach($data['user_id'], ['role' => $data['role']]);
            InboxItem::query()->create([
                'recipient_id' => $data['user_id'], 'actor_id' => $request->user()->id,
                'workspace_id' => $workspace->id, 'type' => 'workspace_shared',
            ]);
        });

        return response()->json(['message' => 'Workspace geteilt.']);
    }

    public function update(Request $request, Workspace $workspace, User $user): JsonResponse
    {
        $this->authorizeOwner($request, $workspace);
        $data = $request->validate(['role' => ['required', Rule::in(['viewer', 'editor'])]]);
        $member = $workspace->memberships()->where('user_id', $user->id)->firstOrFail();
        abort_if($member->role === 'owner', 403);
        $workspace->members()->updateExistingPivot($user->id, ['role' => $data['role']]);

        SidebarChanged::dispatch($user->id);

        return response()->json(['message' => 'Berechtigung aktualisiert.']);
    }

    public function destroy(Request $request, Workspace $workspace, User $user): JsonResponse
    {
        $this->authorizeOwner($request, $workspace);
        $member = $workspace->memberships()->where('user_id', $user->id)->firstOrFail();
        abort_if($member->role === 'owner', 403);
        $workspace->members()->detach($user->id);

        SidebarChanged::dispatch($user->id);

        return response()->json(['message' => 'Zugriff entfernt.']);
    }
}
