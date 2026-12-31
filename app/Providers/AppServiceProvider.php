<?php

namespace App\Providers;

use App\Mcp\Support\ResourceAccessToken;
use App\Models\User;
use App\Models\Workspace;
use App\Services\ArticleReminders;
use App\Services\AudioTranscriptionProvider;
use App\Services\Calendar\CalendarEventSource;
use App\Services\Calendar\CollectionDateSource;
use App\Services\Calendar\TaskDueDateSource;
use App\Services\Catalogs\CatalogProvider;
use App\Services\Catalogs\CatalogRegistry;
use App\Services\Catalogs\Countries;
use App\Services\Catalogs\Ingredients;
use App\Services\LocalizationContext;
use App\Services\OpenAiTranscription;
use App\Services\SidebarChanges;
use App\Services\SmtpConfiguration;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Events\Login;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Queue\Events\JobAttempted;
use Illuminate\Queue\Events\JobProcessing;
use Illuminate\Queue\Jobs\SyncJob;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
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
        $this->app->tag([Ingredients::class, Countries::class], CatalogProvider::class);
        $this->app->scoped(CatalogRegistry::class, fn ($app) => new CatalogRegistry($app->tagged(CatalogProvider::class)));
        $this->app->bind(AudioTranscriptionProvider::class, OpenAiTranscription::class);
        $this->app->scoped(LocalizationContext::class);
        $this->app->singleton(SmtpConfiguration::class);
        $this->app->tag([ArticleReminders::class, CollectionDateSource::class, TaskDueDateSource::class], CalendarEventSource::class);
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        SidebarChanges::register();
        // Keep Laravel's built-in English messages available during migration.
        app('translator')->determineLocalesUsing(fn (array $locales) => [$locales[0], config('localization.default_language'), 'en']);
        Model::preventLazyLoading($this->app->environment('local', 'testing'));
        Passport::loadKeysFrom(storage_path('app/private'));
        Passport::authorizationView('oauth-authorize');
        Passport::useAccessTokenEntity(ResourceAccessToken::class);
        Passport::tokensCan([
            'documents:read' => 'Dokumente und Workspaces lesen, auf die du Zugriff hast',
            'mcp:use' => __('planning.mcp_scope'),
        ]);

        Event::listen([JobProcessing::class, JobAttempted::class], function ($event): void {
            if (! ($event->job instanceof SyncJob)) {
                app(LocalizationContext::class)->reset();
            }
        });
        Event::listen(JobProcessing::class, fn () => app(SmtpConfiguration::class)->apply());

        Event::listen(Login::class, function (Login $event): void {
            if ($event->guard === 'web' && $event->user instanceof User) {
                DB::table('users')->where('id', $event->user->getKey())->update(['last_login_at' => now()]);
            }
        });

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
