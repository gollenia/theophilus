<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Inertia\Inertia;
use Inertia\Response;

class OpenAiSettingsController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return Inertia::render('profile/openai', [
            'configured' => filled($user->openai_api_key),
            'workspaces' => $user->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'color']),
        ]);
    }

    public function update(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $validator = Validator::make($request->all(), ['api_key' => ['required', 'string', 'min:8', 'max:512', 'regex:/^sk-[A-Za-z0-9_-]+$/']]);
        if ($validator->fails()) {
            return back()->withErrors($validator);
        }
        $user->forceFill(['openai_api_key' => $validator->validated()['api_key']])->save();

        return back();
    }

    public function destroy(Request $request): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $user->forceFill(['openai_api_key' => null])->save();

        return back();
    }
}
