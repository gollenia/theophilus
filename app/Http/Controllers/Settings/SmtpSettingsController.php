<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Jobs\SendSmtpTestMail;
use App\Models\SmtpSettings;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class SmtpSettingsController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $this->admin($request);
        $settings = SmtpSettings::query()->find(1);

        return Inertia::render('profile/smtp', [
            'settings' => $settings?->only(['host', 'port', 'encryption', 'username', 'from_address', 'from_name', 'test_status', 'test_error']),
            'hasPassword' => filled($settings?->password),
            'testRecipient' => $user->email,
            'workspaces' => $user->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'color']),
        ]);
    }

    public function update(Request $request): RedirectResponse|HttpResponse
    {
        $this->admin($request);
        $data = $request->validate([
            'host' => ['required', 'string', 'max:253', 'regex:/^[a-zA-Z0-9.:-]+$/'],
            'port' => ['required', 'integer', 'min:1', 'max:65535'],
            'encryption' => ['required', Rule::in(['starttls', 'tls'])],
            'username' => ['nullable', 'string', 'max:255'],
            'password' => ['nullable', 'string', 'max:2048'],
            'from_address' => ['required', 'email', 'max:255'],
            'from_name' => ['required', 'string', 'max:255'],
        ]);
        if (blank($data['password'] ?? null)) {
            unset($data['password']);
        }
        SmtpSettings::query()->updateOrCreate(['id' => 1], $data);

        return $request->wantsJson()
            ? response()->noContent()
            : back()->with('success', 'SMTP-Einstellungen gespeichert.');
    }

    public function test(Request $request): RedirectResponse|HttpResponse
    {
        $this->admin($request);
        $data = $request->validate(['recipient' => ['required', 'email', 'max:255']]);
        $settings = SmtpSettings::query()->findOrFail(1);
        $id = (string) Str::uuid();
        $settings->forceFill(['test_id' => $id, 'test_status' => 'pending', 'test_error' => null])->save();
        SendSmtpTestMail::dispatch($id, $data['recipient'], $request->user()->id);

        return $request->wantsJson() ? response()->noContent() : back();
    }

    public function status(Request $request): JsonResponse
    {
        $this->admin($request);

        $settings = SmtpSettings::query()->find(1, ['test_status', 'test_error']);

        return response()->json(['status' => $settings?->test_status, 'error' => $settings?->test_error]);
    }

    private function admin(Request $request): User
    {
        $user = $request->user();
        abort_unless($user instanceof User && $user->is_admin && $user->is_active, 403);

        return $user;
    }
}
