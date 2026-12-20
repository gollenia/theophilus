<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class InitialSetupController extends Controller
{
    public function show(): Response
    {
        abort_if(DB::table('installation_state')->where('id', 1)->value('setup_completed'), 404);

        return Inertia::render('auth/setup');
    }

    public function store(Request $request): RedirectResponse
    {
        abort_if(DB::table('installation_state')->where('id', 1)->value('setup_completed'), 404);
        $token = $request->input('token');
        $expectedToken = config('app.setup_token');
        if (! is_string($token) || ! is_string($expectedToken) || strlen($expectedToken) < 32 || ! hash_equals($expectedToken, $token)) {
            throw ValidationException::withMessages(['token' => 'Der Einrichtungsschlüssel ist ungültig oder nicht konfiguriert.']);
        }
        if (is_string($request->input('email'))) {
            $request->merge(['email' => mb_strtolower($request->input('email'))]);
        }
        $data = $request->validate([
            'token' => ['required', 'string'],
            'name' => ['required', 'string', 'max:255'],
            'first_name' => ['nullable', 'string', 'max:255'],
            'last_name' => ['nullable', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', Password::defaults(), 'confirmed'],
        ]);
        $user = DB::transaction(function () use ($data): User {
            $state = DB::table('installation_state')->where('id', 1)->lockForUpdate()->first();
            abort_unless($state && ! $state->setup_completed, 404);

            $user = new User;
            $user->forceFill(['name' => $data['name'], 'first_name' => $data['first_name'] ?? null, 'last_name' => $data['last_name'] ?? null, 'email' => mb_strtolower($data['email']), 'password' => $data['password'], 'is_admin' => true, 'is_active' => true]);
            $user->save();
            DB::table('installation_state')->where('id', 1)->update(['setup_completed' => true]);

            return $user;
        });

        Auth::login($user);
        $request->session()->regenerate();

        return redirect()->route('workspaces.index');
    }
}
