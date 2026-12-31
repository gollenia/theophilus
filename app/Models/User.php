<?php

namespace App\Models;

use App\Notifications\QueuedResetPassword;
use App\Notifications\QueuedVerifyEmail;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Sanctum\HasApiTokens;

/**
 * @property int $task_archive_days
 * @property int $id
 * @property string $name
 * @property string|null $first_name
 * @property string|null $last_name
 * @property string $locale
 * @property string $regional_format
 * @property string $email
 * @property Carbon|null $email_verified_at
 * @property string|null $openai_api_key
 * @property string $password
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $last_login_at
 * @property array<int, array<string, mixed>>|null $dashboard
 * @property bool $dashboard_full_width
 */
#[Fillable(['name', 'first_name', 'last_name', 'email', 'password', 'locale', 'regional_format', 'avatar_path', 'color_scheme'])]
#[Hidden(['password', 'remember_token', 'openai_api_key', 'dashboard', 'mcp_tasks_read', 'mcp_tasks_create', 'mcp_ideas_read', 'mcp_ideas_create'])]
class User extends Authenticatable implements HasLocalePreference, MustVerifyEmail, PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable, PasskeyAuthenticatable;

    protected $attributes = [
        'mcp_tasks_read' => false,
        'mcp_tasks_create' => false,
        'mcp_ideas_read' => false,
        'mcp_ideas_create' => false,
        'task_archive_days' => 30,
        'is_admin' => false,
        'is_active' => true,
        'dashboard_full_width' => false,
    ];

    public function preferredLocale(): string
    {
        return in_array($this->locale, config('localization.languages'), true)
            ? $this->locale : config('localization.default_language');
    }

    public function sendPasswordResetNotification($token): void
    {
        $this->notify(new QueuedResetPassword($token));
    }

    public function sendEmailVerificationNotification(): void
    {
        $this->notify(new QueuedVerifyEmail);
    }

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'openai_api_key' => 'encrypted',
            'is_admin' => 'boolean',
            'is_active' => 'boolean',
            'last_login_at' => 'datetime',
            'dashboard' => 'array',
            'mcp_tasks_read' => 'boolean',
            'mcp_tasks_create' => 'boolean',
            'mcp_ideas_read' => 'boolean',
            'mcp_ideas_create' => 'boolean',
            'dashboard_full_width' => 'boolean',
        ];
    }

    /** @return HasMany<Article, $this> */
    public function createdArticles(): HasMany
    {
        return $this->hasMany(Article::class, 'created_by');
    }

    /** @return HasMany<Comment, $this> */
    public function comments(): HasMany
    {
        return $this->hasMany(Comment::class, 'author_id');
    }

    /** @return HasMany<ArticleShare, $this> */
    public function receivedArticleShares(): HasMany
    {
        return $this->hasMany(ArticleShare::class, 'recipient_user_id');
    }

    /** @return HasMany<ArticleShare, $this> */
    public function sentArticleShares(): HasMany
    {
        return $this->hasMany(ArticleShare::class, 'invited_by');
    }

    /** @return HasMany<Article, $this> */
    public function updatedArticles(): HasMany
    {
        return $this->hasMany(Article::class, 'updated_by');
    }

    /** @return HasMany<WorkspaceMembership, $this> */
    public function workspaceMemberships(): HasMany
    {
        return $this->hasMany(WorkspaceMembership::class);
    }

    /** @return BelongsToMany<Workspace, $this> */
    public function workspaces(): BelongsToMany
    {
        return $this->belongsToMany(Workspace::class, 'workspace_user')->withPivot('role')->withTimestamps();
    }
}
