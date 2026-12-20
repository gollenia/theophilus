<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class UserAdministrationController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user instanceof User && $user->is_admin, 403);

        return Inertia::render('profile/users', [
            'users' => User::query()->orderBy('name')->get(['id', 'name', 'email', 'is_admin', 'is_active', 'last_login_at', 'avatar_path'])
                ->map(fn (User $account): array => [
                    'id' => $account->id,
                    'name' => $account->name,
                    'email' => $account->email,
                    'is_admin' => $account->is_admin,
                    'is_active' => $account->is_active,
                    'last_login_at' => $account->last_login_at?->toJSON(),
                    'avatar_url' => $account->avatar_path ? route('administration.users.avatar', $account, false) : null,
                ]),
            'currentUserId' => $user->id,
            'workspaces' => $user->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'description', 'color']),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless($request->user()->is_admin, 403);
        if (is_string($request->input('email'))) {
            $request->merge(['email' => mb_strtolower($request->input('email'))]);
        }
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'first_name' => ['nullable', 'string', 'max:255'],
            'last_name' => ['nullable', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', Rule::unique('users')],
            'password' => ['required', 'string', Password::defaults(), 'confirmed'],
            'is_admin' => ['required', 'boolean'],
        ]);

        DB::transaction(function () use ($data, $request): void {
            DB::table('installation_state')->where('id', 1)->lockForUpdate()->first();
            $actor = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            abort_unless($actor->is_active && $actor->is_admin, 403);
            $user = new User;
            $user->forceFill(['name' => $data['name'], 'first_name' => $data['first_name'] ?? null, 'last_name' => $data['last_name'] ?? null, 'email' => mb_strtolower($data['email']), 'password' => $data['password'], 'is_admin' => $data['is_admin'], 'is_active' => true]);
            $user->save();
        });

        return back();
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        abort_unless($request->user()->is_admin, 403);
        $data = $request->validate(['is_admin' => ['required', 'boolean'], 'is_active' => ['required', 'boolean']]);

        DB::transaction(function () use ($request, $user, $data): void {
            DB::table('installation_state')->where('id', 1)->lockForUpdate()->first();
            $actor = User::query()->lockForUpdate()->findOrFail($request->user()->id);
            abort_unless($actor->is_active && $actor->is_admin, 403);
            $target = User::query()->lockForUpdate()->findOrFail($user->id);
            if ($target->is_admin && $target->is_active && (! $data['is_admin'] || ! $data['is_active'])) {
                if (User::query()->where('is_admin', true)->where('is_active', true)->count() <= 1) {
                    throw ValidationException::withMessages(['is_admin' => 'Der letzte aktive Administrator kann nicht deaktiviert oder herabgestuft werden.']);
                }
            }
            $target->forceFill($data)->save();
            if (! $data['is_active']) {
                $target->tokens()->delete();
                $accessTokens = DB::table('oauth_access_tokens')->where('user_id', $target->id)->select('id');
                DB::table('oauth_refresh_tokens')->whereIn('access_token_id', $accessTokens)->update(['revoked' => true]);
                DB::table('oauth_access_tokens')->where('user_id', $target->id)->update(['revoked' => true]);
                DB::table('oauth_auth_codes')->where('user_id', $target->id)->update(['revoked' => true]);
                $target->forceFill(['remember_token' => null])->save();
            }
        });

        return back();
    }
}
