<?php

use App\Http\Controllers\Article\ArticleSearchController;
use App\Http\Controllers\Article\ArticleTreeController;
use App\Http\Controllers\Article\PublicArticleController;
use App\Http\Controllers\Article\SharedPageController;
use App\Http\Controllers\Auth\InitialSetupController;
use App\Http\Controllers\Auth\PasskeyNameController;
use App\Http\Controllers\Auth\ProfileAvatarController;
use App\Http\Controllers\Auth\ProfileLocalizationController;
use App\Http\Controllers\BibleController;
use App\Http\Controllers\IdeaAudioController;
use App\Http\Controllers\IdeaController;
use App\Http\Controllers\InboxController;
use App\Http\Controllers\LocationSearchController;
use App\Http\Controllers\Settings\AboutController;
use App\Http\Controllers\SidebarController;
use App\Http\Controllers\TagController;
use App\Http\Controllers\TagLinkController;
use App\Http\Controllers\TaskArchiveController;
use App\Http\Controllers\TaskAttachmentController;
use App\Http\Controllers\TaskController;
use App\Http\Controllers\TaskSubtaskController;
use App\Http\Controllers\TaskTagController;
use App\Http\Middleware\SharedPageHeaders;
use App\Models\User;
use App\Services\SidebarData;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::redirect('/', '/workspaces')->name('home');

Route::middleware(SharedPageHeaders::class)->group(function (): void {
    Route::get('shared/{token}', [SharedPageController::class, 'show'])->where('token', '[A-Za-z0-9]{48}')->name('shared-pages.show');
    Route::post('shared/{token}', [SharedPageController::class, 'unlock'])->where('token', '[A-Za-z0-9]{48}')->middleware('throttle:10,1')->name('shared-pages.unlock');
    Route::get('shared/{token}/images/{mediaAsset}', [SharedPageController::class, 'image'])->where('token', '[A-Za-z0-9]{48}')->name('shared-pages.image');
    Route::get('shared/{token}/icon', [SharedPageController::class, 'icon'])->where('token', '[A-Za-z0-9]{48}')->name('shared-pages.icon');
    Route::get('shared/{token}/files/{workspaceFile}', [SharedPageController::class, 'file'])->where('token', '[A-Za-z0-9]{48}')->name('shared-pages.file');
});

Route::middleware('guest')->group(function () {
    Route::get('setup', [InitialSetupController::class, 'show'])->name('setup.show');
    Route::post('setup', [InitialSetupController::class, 'store'])->middleware('throttle:5,1')->name('setup.store');
});

Route::middleware('auth')->group(function () {
    Route::get('tags', [TagController::class, 'page'])->name('tags.index');
    Route::get('tags/catalog', [TagController::class, 'catalog'])->name('tags.catalog');
    Route::post('tags', [TagController::class, 'store'])->name('tags.store');
    Route::get('tags/{tag}', [TagController::class, 'page'])->whereNumber('tag')->name('tags.show');
    Route::patch('tags/{tag}', [TagController::class, 'update'])->name('tags.update');
    Route::delete('tags/{tag}', [TagController::class, 'destroy'])->name('tags.destroy');
    Route::post('tag-links/query', [TagLinkController::class, 'index'])->name('tag-links.index');
    Route::post('tag-links/{article}', [TagLinkController::class, 'store'])->name('tag-links.store');
    Route::delete('tag-links/{article}/{link}', [TagLinkController::class, 'destroy'])->name('tag-links.destroy');

    Route::get('search', [ArticleSearchController::class, 'global'])->name('global-search.index');
    Route::get('d/last', [PublicArticleController::class, 'lastVisited'])->name('public-articles.last-visited');
    Route::get('d/{publicId}', [PublicArticleController::class, 'show'])->where('publicId', '[A-Za-z0-9_-]{22}')->name('public-articles.show');
    Route::get('d/{publicId}/print', [PublicArticleController::class, 'printView'])->where('publicId', '[A-Za-z0-9_-]{22}')->name('public-articles.print');
    Route::get('d/{publicId}/blocks/{block}', [PublicArticleController::class, 'block'])->where('publicId', '[A-Za-z0-9_-]{22}')->name('public-articles.blocks.show');
    Route::get('settings/about', AboutController::class)->name('settings.about');
    Route::group([], base_path('routes/calendar.php'));

    Route::group([], base_path('routes/settings.php'));

    Route::get('bible', [BibleController::class, 'show'])->name('bible.show');
    Route::prefix('ideas')->name('ideas.')->group(function (): void {
        Route::get('/', [IdeaController::class, 'page'])->name('page');
        Route::get('parents/{workspace}', [IdeaController::class, 'parents'])->name('parents');
        Route::get('items', [IdeaController::class, 'index'])->name('index');
        Route::post('items', [IdeaController::class, 'store'])->name('store');
        Route::get('items/{idea}', [IdeaController::class, 'show'])->name('show');
        Route::patch('items/{idea}', [IdeaController::class, 'update'])->name('update');
        Route::delete('items/{idea}', [IdeaController::class, 'destroy'])->name('destroy');
        Route::post('items/{idea}/convert', [IdeaController::class, 'convert'])->name('convert');
        Route::post('items/{idea}/audio', [IdeaAudioController::class, 'store'])->name('audio.store');
        Route::get('items/{idea}/audio/{audio}', [IdeaAudioController::class, 'show'])->name('audio.show');
    });

    Route::get('my-tasks/{task}/project', [TaskController::class, 'project'])->name('tasks.project');
    Route::get('my-tasks', [TaskController::class, 'page'])->name('tasks.page');
    Route::get('tasks/articles/search', [TaskController::class, 'search'])->name('tasks.search');
    Route::put('tasks/sorting', [TaskController::class, 'sorting'])->name('tasks.sorting');
    Route::put('tasks/archive/preferences', [TaskArchiveController::class, 'preferences'])->name('tasks.archive.preferences');
    Route::delete('tasks/archive', [TaskArchiveController::class, 'clear'])->name('tasks.archive.clear');
    Route::patch('tasks/{task}/archive', [TaskArchiveController::class, 'update'])->name('tasks.archive.update');
    Route::apiResource('tasks', TaskController::class);
    Route::apiResource('tasks.subtasks', TaskSubtaskController::class)->only(['store', 'update', 'destroy'])->scoped();
    Route::apiResource('task-tags', TaskTagController::class)->except(['show']);
    Route::post('tasks/{task}/attachments', [TaskAttachmentController::class, 'store'])->name('tasks.attachments.store');
    Route::get('tasks/{task}/attachments/{attachment}', [TaskAttachmentController::class, 'show'])->name('tasks.attachments.show');
    Route::delete('tasks/{task}/attachments/{attachment}', [TaskAttachmentController::class, 'destroy'])->name('tasks.attachments.destroy');
    Route::get('sidebar', SidebarController::class)->name('sidebar');
    Route::get('inbox', [InboxController::class, 'index'])->name('inbox.index');
    Route::get('inbox/preview', [InboxController::class, 'preview'])->name('inbox.preview');
    Route::patch('inbox/{inboxItem}', [InboxController::class, 'update'])->name('inbox.update');
    Route::post('inbox/{inboxItem}/reschedule', [InboxController::class, 'reschedule'])->name('inbox.reschedule');
    Route::post('inbox/{inboxItem}/open', [InboxController::class, 'open'])->name('inbox.open');
    Route::post('inbox/{inboxItem}/approve', [InboxController::class, 'approve'])->name('inbox.approve');
    Route::delete('inbox/{inboxItem}', [InboxController::class, 'destroy'])->name('inbox.destroy');
    Route::patch('profile/localization', ProfileLocalizationController::class)->name('profile.localization.update');
    Route::get('profile/avatar', [ProfileAvatarController::class, 'show'])->name('profile.avatar.show');
    Route::post('profile/avatar', [ProfileAvatarController::class, 'store'])->name('profile.avatar.store');
    Route::delete('profile/avatar', [ProfileAvatarController::class, 'destroy'])->name('profile.avatar.destroy');
    Route::patch('profile/passkeys/{passkeyId}/name', PasskeyNameController::class)->whereNumber('passkeyId')->name('profile.passkeys.name.update');
    Route::get('profile', function () {
        $user = request()->user();
        abort_unless($user instanceof User, 403);

        return Inertia::render('profile/edit', [
            'workspaces' => fn () => app(SidebarData::class)->summaries(),
            'passkeys' => fn () => $user->passkeys()->latest()->get(['id', 'name', 'created_at', 'last_used_at']),
        ]);
    })->name('profile.edit');

    Route::group([], base_path('routes/workspaces.php'));

    Route::scopeBindings()->prefix('workspaces/{workspace:slug}')->group(function () {
        Route::group([], base_path('routes/workspace-resources.php'));

        Route::group([], base_path('routes/media.php'));

        Route::get('locations/search', LocationSearchController::class)->name('locations.search');
        Route::get('search', [ArticleSearchController::class, 'index'])
            ->name('articles.search');

        Route::put('articles/tree', [ArticleTreeController::class, 'update'])
            ->name('articles.tree.update');

        Route::group([], base_path('routes/collections.php'));

        Route::group([], base_path('routes/articles.php'));

    });
});
