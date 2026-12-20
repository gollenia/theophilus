<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class PasskeyNameController extends Controller
{
    /**
     * Handle the incoming request.
     */
    public function __invoke(Request $request, int $passkeyId): RedirectResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        $passkey = $user->passkeys()->findOrFail($passkeyId);
        $validated = $request->validate(['name' => ['required', 'string', 'max:255']]);
        $passkey->update(['name' => $validated['name']]);

        return back();
    }
}
