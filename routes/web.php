<?php

use App\Http\Controllers\AboutController;
use App\Http\Controllers\ArticleBlockController;
use App\Http\Controllers\ArticleCommentController;
use App\Http\Controllers\ArticleController;
use App\Http\Controllers\ArticleCoverImageController;
use App\Http\Controllers\ArticleFavoriteController;
use App\Http\Controllers\ArticleIconController;
use App\Http\Controllers\ArticleImportController;
use App\Http\Controllers\ArticlePdfController;
use App\Http\Controllers\ArticlePublicShareController;
use App\Http\Controllers\ArticleSearchController;
use App\Http\Controllers\ArticleShareController;
use App\Http\Controllers\ArticleShareMailController;
use App\Http\Controllers\ArticleTreeController;
use App\Http\Controllers\AudioTranscriptionController;
use App\Http\Controllers\BibleController;
use App\Http\Controllers\ChartDataController;
use App\Http\Controllers\CollectionCellController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\CollectionEntryController;
use App\Http\Controllers\CollectionIconController;
use App\Http\Controllers\CollectionNavigationController;
use App\Http\Controllers\CollectionPropertyController;
use App\Http\Controllers\CollectionSmartFillController;
use App\Http\Controllers\CollectionViewController;
use App\Http\Controllers\CountdownCalendarController;
use App\Http\Controllers\DashboardLayoutController;
use App\Http\Controllers\FileFolderController;
use App\Http\Controllers\GoogleCalendarArticleLinkController;
use App\Http\Controllers\GoogleCalendarController;
use App\Http\Controllers\InboxController;
use App\Http\Controllers\InitialSetupController;
use App\Http\Controllers\LocationSearchController;
use App\Http\Controllers\McpSettingsController;
use App\Http\Controllers\MediaAssetController;
use App\Http\Controllers\MediaFolderController;
use App\Http\Controllers\OpenAiSettingsController;
use App\Http\Controllers\PasskeyNameController;
use App\Http\Controllers\PersonalDashboardController;
use App\Http\Controllers\ProfileAvatarController;
use App\Http\Controllers\PublicArticleController;
use App\Http\Controllers\SharedPageController;
use App\Http\Controllers\SmoothTextController;
use App\Http\Controllers\SmtpSettingsController;
use App\Http\Controllers\TemplateController;
use App\Http\Controllers\TranscriptBlocksController;
use App\Http\Controllers\UserAdministrationController;
use App\Http\Controllers\WorkspaceController;
use App\Http\Controllers\WorkspaceFileController;
use App\Http\Controllers\WorkspaceIconController;
use App\Http\Controllers\WorkspaceMemberController;
use App\Http\Middleware\SharedPageHeaders;
use App\Models\User;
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
    Route::get('search', [ArticleSearchController::class, 'global'])->name('global-search.index');
    Route::get('d/{publicId}', [PublicArticleController::class, 'show'])->where('publicId', '[A-Za-z0-9_-]{22}')->name('public-articles.show');
    Route::get('d/{publicId}/print', [PublicArticleController::class, 'printView'])->where('publicId', '[A-Za-z0-9_-]{22}')->name('public-articles.print');
    Route::get('d/{publicId}/blocks/{block}', [PublicArticleController::class, 'block'])->where('publicId', '[A-Za-z0-9_-]{22}')->name('public-articles.blocks.show');
    Route::get('settings/about', AboutController::class)->name('settings.about');
    Route::get('settings/google-calendar', [GoogleCalendarController::class, 'settings'])->name('settings.google-calendar.index');
    Route::get('settings/google-calendar/connect', [GoogleCalendarController::class, 'connect'])->name('settings.google-calendar.connect');
    Route::get('settings/google-calendar/callback', [GoogleCalendarController::class, 'callback'])->name('settings.google-calendar.callback');
    Route::delete('settings/google-calendar', [GoogleCalendarController::class, 'disconnect'])->name('settings.google-calendar.disconnect');
    Route::get('calendar', [GoogleCalendarController::class, 'index'])->name('google-calendar.index');
    Route::get('calendar/calendars', [GoogleCalendarController::class, 'calendars'])->name('google-calendar.calendars');
    Route::get('calendar/upcoming', [GoogleCalendarController::class, 'upcoming'])->name('google-calendar.upcoming');
    Route::get('calendar/article-search', [GoogleCalendarArticleLinkController::class, 'search'])->name('google-calendar.article-search');
    Route::get('calendar/article-links', [GoogleCalendarArticleLinkController::class, 'index'])->name('google-calendar.article-links.index');
    Route::post('calendar/article-links', [GoogleCalendarArticleLinkController::class, 'store'])->name('google-calendar.article-links.store');
    Route::delete('calendar/article-links', [GoogleCalendarArticleLinkController::class, 'destroy'])->name('google-calendar.article-links.destroy');
    Route::get('calendar/events', [GoogleCalendarController::class, 'events'])->name('google-calendar.events');
    Route::post('calendar/countdown-reference', [CountdownCalendarController::class, 'reference'])->name('google-calendar.countdown.reference');
    Route::post('calendar/countdown-event', [CountdownCalendarController::class, 'show'])->name('google-calendar.countdown.show');
    Route::post('calendar/events', [GoogleCalendarController::class, 'store'])->name('google-calendar.store');
    Route::get('settings/openai', [OpenAiSettingsController::class, 'index'])->name('settings.openai.index');
    Route::put('settings/openai', [OpenAiSettingsController::class, 'update'])->name('settings.openai.update');
    Route::delete('settings/openai', [OpenAiSettingsController::class, 'destroy'])->name('settings.openai.destroy');
    Route::get('settings/mcp', [McpSettingsController::class, 'index'])->name('settings.mcp.index');
    Route::put('settings/mcp/{workspace:slug}', [McpSettingsController::class, 'update'])->name('settings.mcp.update');
    Route::get('settings/smtp', [SmtpSettingsController::class, 'index'])->name('settings.smtp.index');
    Route::put('settings/smtp', [SmtpSettingsController::class, 'update'])->name('settings.smtp.update');
    Route::post('settings/smtp/test', [SmtpSettingsController::class, 'test'])->middleware('throttle:5,1')->name('settings.smtp.test');
    Route::get('settings/smtp/status', [SmtpSettingsController::class, 'status'])->name('settings.smtp.status');
    Route::get('administration/users', [UserAdministrationController::class, 'index'])->name('administration.users.index');
    Route::post('administration/users', [UserAdministrationController::class, 'store'])->name('administration.users.store');
    Route::get('administration/users/{user}/avatar', [ProfileAvatarController::class, 'showForAdministrator'])->name('administration.users.avatar');
    Route::patch('administration/users/{user}', [UserAdministrationController::class, 'update'])->name('administration.users.update');
    Route::get('bible', [BibleController::class, 'show'])->name('bible.show');
    Route::get('inbox', [InboxController::class, 'index'])->name('inbox.index');
    Route::post('inbox/{inboxItem}/open', [InboxController::class, 'open'])->name('inbox.open');
    Route::post('inbox/{inboxItem}/approve', [InboxController::class, 'approve'])->name('inbox.approve');
    Route::delete('inbox/{inboxItem}', [InboxController::class, 'destroy'])->name('inbox.destroy');
    Route::get('profile/avatar', [ProfileAvatarController::class, 'show'])->name('profile.avatar.show');
    Route::post('profile/avatar', [ProfileAvatarController::class, 'store'])->name('profile.avatar.store');
    Route::delete('profile/avatar', [ProfileAvatarController::class, 'destroy'])->name('profile.avatar.destroy');
    Route::patch('profile/passkeys/{passkeyId}/name', PasskeyNameController::class)->whereNumber('passkeyId')->name('profile.passkeys.name.update');
    Route::get('profile', function () {
        $user = request()->user();
        abort_unless($user instanceof User, 403);

        return Inertia::render('profile/edit', [
            'workspaces' => $user->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug', 'icon', 'icon_type', 'color']),
            'passkeys' => $user->passkeys()->latest()->get(['id', 'name', 'created_at', 'last_used_at']),
        ]);
    })->name('profile.edit');

    Route::resource('workspaces', WorkspaceController::class)
        ->only(['index', 'store', 'show', 'update', 'destroy'])
        ->parameters(['workspaces' => 'workspace'])
        ->scoped(['workspace' => 'slug']);

    Route::put('dashboard', [PersonalDashboardController::class, 'update'])->name('dashboard.update');
    Route::put('dashboard/layout', [DashboardLayoutController::class, 'updatePersonal'])->name('dashboard.layout.update');
    Route::put('workspaces/{workspace:slug}/dashboard/layout', [DashboardLayoutController::class, 'updateWorkspace'])->name('workspaces.dashboard.layout.update');

    Route::delete('shared-articles/{article}', [ArticleShareController::class, 'leave'])->name('shared-articles.leave');
    Route::post('shared-articles/{article}/adopt', [ArticleShareController::class, 'adopt'])->name('shared-articles.adopt');

    Route::put('workspaces/{workspace:slug}/icon', [WorkspaceIconController::class, 'update'])
        ->name('workspaces.icon.update');

    Route::put('workspaces/{workspace:slug}/dashboard', [WorkspaceController::class, 'updateDashboard'])->name('workspaces.dashboard.update');

    Route::get('workspaces/{workspace:slug}/icon', [WorkspaceIconController::class, 'show'])
        ->name('workspaces.icon.show');

    Route::get('workspaces/{workspace:slug}/members', [WorkspaceMemberController::class, 'index'])->name('workspaces.members.index');
    Route::post('workspaces/{workspace:slug}/members', [WorkspaceMemberController::class, 'store'])->name('workspaces.members.store');
    Route::patch('workspaces/{workspace:slug}/members/{user}', [WorkspaceMemberController::class, 'update'])->withoutScopedBindings()->name('workspaces.members.update');
    Route::delete('workspaces/{workspace:slug}/members/{user}', [WorkspaceMemberController::class, 'destroy'])->withoutScopedBindings()->name('workspaces.members.destroy');

    Route::scopeBindings()->prefix('workspaces/{workspace:slug}')->group(function () {
        Route::get('files', [WorkspaceFileController::class, 'index'])->name('files.index');
        Route::get('files/options', [WorkspaceFileController::class, 'options'])->name('files.options');
        Route::post('files', [WorkspaceFileController::class, 'store'])->name('files.store');
        Route::post('files/folders', [FileFolderController::class, 'store'])->name('files.folders.store');
        Route::patch('files/folders/{fileFolder}', [FileFolderController::class, 'update'])->withoutScopedBindings()->name('files.folders.update');
        Route::delete('files/folders/{fileFolder}', [FileFolderController::class, 'destroy'])->withoutScopedBindings()->name('files.folders.destroy');
        Route::patch('files/{workspaceFile}/folder', [WorkspaceFileController::class, 'move'])->withoutScopedBindings()->name('files.move');
        Route::get('files/{workspaceFile}/download', [WorkspaceFileController::class, 'download'])->withoutScopedBindings()->name('files.download');
        Route::delete('files/{workspaceFile}', [WorkspaceFileController::class, 'destroy'])->withoutScopedBindings()->name('files.destroy');
        Route::get('chart-data', [ChartDataController::class, 'index'])->name('chart-data.index');
        Route::get('chart-data/{collection}', [ChartDataController::class, 'show'])->name('chart-data.show');
        Route::get('templates', [TemplateController::class, 'index'])->name('templates.index');
        Route::post('templates', [TemplateController::class, 'store'])->name('templates.store');
        Route::get('media', [MediaAssetController::class, 'index'])->name('media.index');
        Route::get('media/options', [MediaAssetController::class, 'options'])->name('media.options');
        Route::post('media/folders', [MediaFolderController::class, 'store'])->name('media.folders.store');
        Route::patch('media/folders/{mediaFolder}', [MediaFolderController::class, 'update'])->name('media.folders.update')->withoutScopedBindings();
        Route::delete('media/folders/{mediaFolder}', [MediaFolderController::class, 'destroy'])->name('media.folders.destroy')->withoutScopedBindings();
        Route::patch('media/{mediaAsset}/folder', [MediaAssetController::class, 'move'])->name('media.move')->withoutScopedBindings();
        Route::post('media', [MediaAssetController::class, 'upload'])->name('media.upload');
        Route::get('media/{mediaAsset}', [MediaAssetController::class, 'preview'])->name('media.preview')->withoutScopedBindings();
        Route::delete('media/{mediaAsset}', [MediaAssetController::class, 'destroy'])->name('media.destroy')->withoutScopedBindings();
        Route::get('locations/search', LocationSearchController::class)->name('locations.search');
        Route::get('search', [ArticleSearchController::class, 'index'])
            ->name('articles.search');

        Route::put('articles/tree', [ArticleTreeController::class, 'update'])
            ->name('articles.tree.update');

        Route::post('collections/{collection}/duplicate', [CollectionController::class, 'duplicate'])->name('collections.duplicate');
        Route::resource('collections', CollectionController::class)->only(['store', 'show', 'update', 'destroy']);
        Route::put('collections/{collection}/icon', [CollectionIconController::class, 'update'])->name('collections.icon.update');
        Route::get('collections/{collection}/icon', [CollectionIconController::class, 'show'])->name('collections.icon.show');
        Route::get('collections/{collection}/navigation', [CollectionNavigationController::class, 'index'])->name('collections.navigation.index');
        Route::post('collections/{collection}/entries', [CollectionEntryController::class, 'store'])->name('collections.entries.store');
        Route::post('collections/{collection}/entries/{article}/duplicate', [CollectionEntryController::class, 'duplicate'])->withoutScopedBindings()->name('collections.entries.duplicate');
        Route::delete('collections/{collection}/entries/{article}', [CollectionEntryController::class, 'destroy'])->withoutScopedBindings()->name('collections.entries.destroy');
        Route::post('collections/{collection}/properties', [CollectionPropertyController::class, 'store'])->name('collections.properties.store');
        Route::post('collections/{collection}/properties/{property}/options', [CollectionPropertyController::class, 'storeOption'])->name('collections.properties.options.store');
        Route::patch('collections/{collection}/properties/{property}', [CollectionPropertyController::class, 'update'])->name('collections.properties.update');
        Route::get('collections/{collection}/properties/{property}/deletion', [CollectionPropertyController::class, 'deletion'])->withoutScopedBindings()->name('collections.properties.deletion');
        Route::delete('collections/{collection}/properties/{property}', [CollectionPropertyController::class, 'destroy'])->withoutScopedBindings()->name('collections.properties.destroy');
        Route::put('collections/{collection}/properties/{property}/icon', [CollectionPropertyController::class, 'updateIcon'])->name('collections.properties.icon.update');
        Route::put('collections/{collection}/board', [CollectionViewController::class, 'board'])->name('collections.board.configure');
        Route::put('collections/{collection}/board/move', [CollectionViewController::class, 'move'])->name('collections.board.move');
        Route::put('collections/{collection}/timeline', [CollectionViewController::class, 'timeline'])->name('collections.timeline.configure');
        Route::put('collections/{collection}/map', [CollectionViewController::class, 'map'])->name('collections.map.configure');
        Route::put('collections/{collection}/calendar', [CollectionViewController::class, 'calendar'])->name('collections.calendar.configure');
        Route::put('collections/{collection}/gantt', [CollectionViewController::class, 'gantt'])->name('collections.gantt.configure');
        Route::post('collections/{collection}/view', [CollectionViewController::class, 'store'])->name('collections.view.store');
        Route::put('collections/{collection}/view', [CollectionViewController::class, 'update'])->name('collections.view.update');
        Route::delete('collections/{collection}/view', [CollectionViewController::class, 'destroy'])->name('collections.view.destroy');
        Route::patch('collections/{collection}/view/name', [CollectionViewController::class, 'rename'])->name('collections.view.rename');
        Route::patch('collections/{collection}/view/icon', [CollectionViewController::class, 'icon'])->name('collections.view.icon');
        Route::post('collections/{collection}/smart-fill', [CollectionSmartFillController::class, 'store'])->name('collections.smart-fill.store');
        Route::put('collections/{collection}/entries/{article}/properties/{property}', [CollectionCellController::class, 'update'])
            ->withoutScopedBindings()
            ->name('collections.cells.update');

        Route::post('articles/{article}/transcript-blocks', [TranscriptBlocksController::class, 'store'])->name('articles.transcript-blocks.store');
        Route::post('articles/{article}/smooth-text', [SmoothTextController::class, 'store'])->name('articles.smooth-text.store');
        Route::post('articles/{article}/duplicate', [ArticleController::class, 'duplicate'])->name('articles.duplicate');
        Route::get('articles/{article}/shares', [ArticleShareController::class, 'index'])->name('articles.shares.index');
        Route::get('articles/{article}/public-share', [ArticlePublicShareController::class, 'show'])->name('articles.public-share.show');
        Route::post('articles/{article}/public-share', [ArticlePublicShareController::class, 'store'])->name('articles.public-share.store');
        Route::delete('articles/{article}/public-share', [ArticlePublicShareController::class, 'destroy'])->name('articles.public-share.destroy');
        Route::post('articles/{article}/share-mail', [ArticleShareMailController::class, 'store'])->middleware('throttle:10,1')->name('articles.share-mail.store');
        Route::post('articles/{article}/shares', [ArticleShareController::class, 'store'])->name('articles.shares.store');
        Route::patch('articles/{article}/shares/{articleShare}', [ArticleShareController::class, 'update'])->withoutScopedBindings()->name('articles.shares.update');
        Route::delete('articles/{article}/shares/{articleShare}', [ArticleShareController::class, 'destroy'])->withoutScopedBindings()->name('articles.shares.destroy');
        Route::post('articles/{article}/favorite', [ArticleFavoriteController::class, 'store'])->name('articles.favorites.store');
        Route::delete('articles/{article}/favorite', [ArticleFavoriteController::class, 'destroy'])->name('articles.favorites.destroy');
        Route::get('articles/{article}/print', [ArticleController::class, 'printView'])->name('articles.print');
        Route::post('articles/{article}/pdf', [ArticlePdfController::class, 'store'])->middleware('throttle:10,1')->name('articles.pdf');
        Route::get('articles/{article}/pdf/{export}', [ArticlePdfController::class, 'show'])->name('articles.pdf.status');
        Route::patch('articles/{article}/layout', [ArticleController::class, 'updateLayout'])->name('articles.layout.update');
        Route::post('articles/import', [ArticleImportController::class, 'store'])->name('articles.import');
        Route::get('articles/{article}/template-content/{template}', [TemplateController::class, 'content'])->withoutScopedBindings()->name('articles.template-content');
        Route::resource('articles', ArticleController::class)
            ->only(['store', 'show', 'update', 'destroy']);

        Route::post('articles/{article}/cover-image', [ArticleCoverImageController::class, 'store'])->name('articles.cover-image.store');
        Route::put('articles/{article}/cover-image', [ArticleCoverImageController::class, 'select'])->name('articles.cover-image.select');
        Route::patch('articles/{article}/cover-image/focus', [ArticleCoverImageController::class, 'focus'])->name('articles.cover-image.focus');
        Route::post('articles/{article}/media', [MediaAssetController::class, 'store'])->name('articles.media.store');
        Route::get('articles/{article}/comments', [ArticleCommentController::class, 'index'])->name('articles.comments.index');
        Route::get('articles/{article}/annotations', [ArticleCommentController::class, 'annotations'])->name('articles.annotations.index');
        Route::post('articles/{article}/annotations', [ArticleCommentController::class, 'storeAnnotation'])->name('articles.annotations.store');
        Route::patch('articles/{article}/annotations/{comment}', [ArticleCommentController::class, 'updateAnnotation'])->name('articles.annotations.update');
        Route::delete('articles/{article}/annotations/{comment}', [ArticleCommentController::class, 'destroyAnnotation'])->name('articles.annotations.destroy');
        Route::get('articles/{article}/comments/summary', [ArticleCommentController::class, 'summary'])->name('articles.comments.summary');
        Route::post('articles/{article}/comments', [ArticleCommentController::class, 'store'])->name('articles.comments.store');
        Route::get('articles/{article}/blocks/{block}', [ArticleBlockController::class, 'show'])->name('articles.blocks.show');
        Route::get('articles/{article}/child-pages', [ArticleController::class, 'childPages'])->name('articles.child-pages.index');
        Route::patch('articles/{article}/comments/{comment}', [ArticleCommentController::class, 'update'])->name('articles.comments.update');
        Route::get('articles/{article}/media/{mediaAsset}', [MediaAssetController::class, 'show'])->withoutScopedBindings()->name('articles.media.show');
        Route::get('articles/{article}/files/{workspaceFile}/download', [WorkspaceFileController::class, 'downloadForArticle'])->withoutScopedBindings()->name('articles.files.download');
        Route::get('articles/{article}/files/{workspaceFile}/audio', [WorkspaceFileController::class, 'audioForArticle'])->withoutScopedBindings()->name('articles.files.audio');
        Route::get('articles/{article}/files/{workspaceFile}/transcription', [AudioTranscriptionController::class, 'show'])->withoutScopedBindings()->name('articles.files.transcription.show');
        Route::post('articles/{article}/files/{workspaceFile}/transcription', [AudioTranscriptionController::class, 'store'])->withoutScopedBindings()->name('articles.files.transcription.store');
        Route::get('articles/{article}/cover-image', [ArticleCoverImageController::class, 'show'])->name('articles.cover-image.show');
        Route::delete('articles/{article}/cover-image', [ArticleCoverImageController::class, 'destroy'])->name('articles.cover-image.destroy');

        Route::put('articles/{article}/icon', [ArticleIconController::class, 'update'])
            ->name('articles.icon.update');

        Route::get('articles/{article}/icon', [ArticleIconController::class, 'show'])
            ->name('articles.icon.show');
    });
});
