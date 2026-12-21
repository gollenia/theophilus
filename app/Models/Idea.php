<?php

namespace App\Models;

use Database\Factories\IdeaFactory;
use Illuminate\Contracts\Auth\Authenticatable;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/** @property list<array<string,mixed>> $content */
#[Fillable(['user_id', 'title', 'content', 'plain_text', 'version', 'has_audio'])]
class Idea extends Model
{
    /** @use HasFactory<IdeaFactory> */
    use HasFactory, HasUuids;

    protected $hidden = ['user_id', 'plain_text'];

    protected function casts(): array
    {
        return ['content' => 'array', 'has_audio' => 'boolean'];
    }

    /** @return HasMany<IdeaAudio,$this> */
    public function audios(): HasMany
    {
        return $this->hasMany(IdeaAudio::class);
    }

    public function authorizeOwner(?Authenticatable $user): void
    {
        abort_unless($user instanceof User && $this->user_id === $user->id, 404);
    }

    public function locked(int $version): self
    {
        $current = self::query()->whereKey($this->id)->lockForUpdate()->firstOrFail();
        abort_if($current->version !== $version, 409, 'Die Idee wurde inzwischen geändert. Bitte neu laden.');

        return $current;
    }

    /** @param list<int> $transferred */
    public function discard(array $transferred = []): void
    {
        $paths = $this->audios()->whereNotIn('id', $transferred)->pluck('path')->all();
        $this->delete();
        if ($paths) {
            DB::afterCommit(fn () => Storage::disk(config('filesystems.content_disk'))->delete($paths));
        }
    }
}
