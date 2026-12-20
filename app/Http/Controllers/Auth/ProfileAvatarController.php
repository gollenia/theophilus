<?php

namespace App\Http\Controllers\Auth;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use RuntimeException;
use Symfony\Component\HttpFoundation\StreamedResponse;
use Throwable;

class ProfileAvatarController extends Controller
{
    public function show(Request $request): StreamedResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);

        return $this->avatarResponse($user);
    }

    public function showForAdministrator(Request $request, User $user): StreamedResponse
    {
        $actor = $request->user();
        abort_unless($actor instanceof User && $actor->is_admin, 403);

        return $this->avatarResponse($user);
    }

    private function avatarResponse(User $user): StreamedResponse
    {
        $path = $user->avatar_path;
        abort_unless(is_string($path) && str_starts_with($path, 'avatars/'.$user->id.'/') && Storage::disk(config('filesystems.content_disk'))->exists($path), 404);

        return Storage::disk(config('filesystems.content_disk'))->response($path, null, ['Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff']);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->validate(['avatar' => ['required', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120']]);
        $userId = $request->user()->id;
        $path = $request->file('avatar')->store('avatars/'.$userId, config('filesystems.content_disk'));
        throw_unless(is_string($path), RuntimeException::class, 'Profilbild konnte nicht gespeichert werden.');
        try {
            $oldPath = DB::transaction(function () use ($userId, $path): ?string {
                $user = User::query()->lockForUpdate()->findOrFail($userId);
                $oldPath = $user->avatar_path;
                $user->forceFill(['avatar_path' => $path])->save();

                return $oldPath;
            });
        } catch (Throwable $exception) {
            Storage::disk(config('filesystems.content_disk'))->delete($path);
            throw $exception;
        }
        if (is_string($oldPath) && str_starts_with($oldPath, 'avatars/'.$userId.'/')) {
            Storage::disk(config('filesystems.content_disk'))->delete($oldPath);
        }

        return back();
    }

    public function destroy(Request $request): RedirectResponse
    {
        $userId = $request->user()->id;
        $oldPath = DB::transaction(function () use ($userId): ?string {
            $user = User::query()->lockForUpdate()->findOrFail($userId);
            $oldPath = $user->avatar_path;
            $user->forceFill(['avatar_path' => null])->save();

            return $oldPath;
        });
        if (is_string($oldPath) && str_starts_with($oldPath, 'avatars/'.$userId.'/')) {
            Storage::disk(config('filesystems.content_disk'))->delete($oldPath);
        }

        return back();
    }
}
