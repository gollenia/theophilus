<?php

namespace App\Providers;

use App\Mcp\Support\ResourceAccessToken;
use App\Models\User;
use App\Models\Workspace;
use App\Services\AudioTranscriptionProvider;
use App\Services\OpenAiTranscription;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use Laravel\Passport\Passport;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->bind(AudioTranscriptionProvider::class, OpenAiTranscription::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        Passport::loadKeysFrom(storage_path('app/private'));
        Passport::authorizationView('oauth-authorize');
        Passport::useAccessTokenEntity(ResourceAccessToken::class);
        Passport::tokensCan([
            'documents:read' => 'Dokumente und Workspaces lesen, auf die du Zugriff hast',
            'mcp:use' => 'Workspaces und Dokumente lesen sowie im Rahmen deiner Rechte erstellen und bearbeiten',
        ]);

        User::created(function (User $user): void {
            $workspace = Workspace::query()->create([
                'name' => "{$user->name}'s Workspace",
                'slug' => "personal-{$user->id}",
            ]);

            $workspace->members()->attach($user, ['role' => 'owner']);
        });
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }
}
