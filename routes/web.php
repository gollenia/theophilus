<?php

use App\Http\Controllers\ArticleBlockController;
use App\Http\Controllers\ArticleCommentController;
use App\Http\Controllers\ArticleController;
use App\Http\Controllers\ArticleCoverImageController;
use App\Http\Controllers\ArticleFavoriteController;
use App\Http\Controllers\ArticleIconController;
use App\Http\Controllers\ArticleSearchController;
use App\Http\Controllers\ArticleTreeController;
use App\Http\Controllers\BibleController;
use App\Http\Controllers\CollectionCellController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\CollectionEntryController;
use App\Http\Controllers\CollectionIconController;
use App\Http\Controllers\CollectionPropertyController;
use App\Http\Controllers\CollectionViewController;
use App\Http\Controllers\InitialSetupController;
use App\Http\Controllers\LocationSearchController;
use App\Http\Controllers\McpSettingsController;
use App\Http\Controllers\MediaAssetController;
use App\Http\Controllers\MediaFolderController;
use App\Http\Controllers\TemplateController;
use App\Http\Controllers\UserAdministrationController;
use App\Http\Controllers\WorkspaceController;
use App\Http\Controllers\WorkspaceIconController;
use App\Models\User;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::redirect('/', '/workspaces');

Route::middleware('guest')->group(function () {
    Route::get('setup', [InitialSetupController::class, 'show'])->name('setup.show');
    Route::post('setup', [InitialSetupController::class, 'store'])->middleware('throttle:5,1')->name('setup.store');
});

Route::middleware('auth')->group(function () {
    Route::get('settings/mcp', [McpSettingsController::class, 'index'])->name('settings.mcp.index');
    Route::put('settings/mcp/{workspace:slug}', [McpSettingsController::class, 'update'])->name('settings.mcp.update');
    Route::get('administration/users', [UserAdministrationController::class, 'index'])->name('administration.users.index');
    Route::post('administration/users', [UserAdministrationController::class, 'store'])->name('administration.users.store');
    Route::patch('administration/users/{user}', [UserAdministrationController::class, 'update'])->name('administration.users.update');
    Route::get('bible', [BibleController::class, 'show'])->name('bible.show');
    Route::get('profile', function () {
        $user = request()->user();
        abort_unless($user instanceof User, 403);

        return Inertia::render('profile/edit', [
            'workspaces' => $user->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug']),
            'passkeys' => $user->passkeys()->latest()->get(['id', 'name', 'created_at', 'last_used_at']),
        ]);
    })->name('profile.edit');

    Route::resource('workspaces', WorkspaceController::class)
        ->only(['index', 'store', 'show', 'update', 'destroy'])
        ->parameters(['workspaces' => 'workspace'])
        ->scoped(['workspace' => 'slug']);

    Route::put('workspaces/{workspace:slug}/icon', [WorkspaceIconController::class, 'update'])
        ->name('workspaces.icon.update');

    Route::put('workspaces/{workspace:slug}/dashboard', [WorkspaceController::class, 'updateDashboard'])->name('workspaces.dashboard.update');

    Route::get('workspaces/{workspace:slug}/icon', [WorkspaceIconController::class, 'show'])
        ->name('workspaces.icon.show');

    Route::scopeBindings()->prefix('workspaces/{workspace:slug}')->group(function () {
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
        Route::post('collections/{collection}/entries', [CollectionEntryController::class, 'store'])->name('collections.entries.store');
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
        Route::post('collections/{collection}/view', [CollectionViewController::class, 'store'])->name('collections.view.store');
        Route::put('collections/{collection}/view', [CollectionViewController::class, 'update'])->name('collections.view.update');
        Route::delete('collections/{collection}/view', [CollectionViewController::class, 'destroy'])->name('collections.view.destroy');
        Route::patch('collections/{collection}/view/name', [CollectionViewController::class, 'rename'])->name('collections.view.rename');
        Route::patch('collections/{collection}/view/icon', [CollectionViewController::class, 'icon'])->name('collections.view.icon');
        Route::put('collections/{collection}/entries/{article}/properties/{property}', [CollectionCellController::class, 'update'])
            ->withoutScopedBindings()
            ->name('collections.cells.update');

        Route::post('articles/{article}/duplicate', [ArticleController::class, 'duplicate'])->name('articles.duplicate');
        Route::post('articles/{article}/favorite', [ArticleFavoriteController::class, 'store'])->name('articles.favorites.store');
        Route::delete('articles/{article}/favorite', [ArticleFavoriteController::class, 'destroy'])->name('articles.favorites.destroy');
        Route::get('articles/{article}/print', [ArticleController::class, 'printView'])->name('articles.print');
        Route::patch('articles/{article}/layout', [ArticleController::class, 'updateLayout'])->name('articles.layout.update');
        Route::resource('articles', ArticleController::class)
            ->only(['store', 'show', 'update', 'destroy']);

        Route::post('articles/{article}/cover-image', [ArticleCoverImageController::class, 'store'])->name('articles.cover-image.store');
        Route::put('articles/{article}/cover-image', [ArticleCoverImageController::class, 'select'])->name('articles.cover-image.select');
        Route::post('articles/{article}/media', [MediaAssetController::class, 'store'])->name('articles.media.store');
        Route::get('articles/{article}/comments', [ArticleCommentController::class, 'index'])->name('articles.comments.index');
        Route::get('articles/{article}/annotations', [ArticleCommentController::class, 'annotations'])->name('articles.annotations.index');
        Route::post('articles/{article}/annotations', [ArticleCommentController::class, 'storeAnnotation'])->name('articles.annotations.store');
        Route::patch('articles/{article}/annotations/{comment}', [ArticleCommentController::class, 'updateAnnotation'])->name('articles.annotations.update');
        Route::delete('articles/{article}/annotations/{comment}', [ArticleCommentController::class, 'destroyAnnotation'])->name('articles.annotations.destroy');
        Route::get('articles/{article}/comments/summary', [ArticleCommentController::class, 'summary'])->name('articles.comments.summary');
        Route::post('articles/{article}/comments', [ArticleCommentController::class, 'store'])->name('articles.comments.store');
        Route::get('articles/{article}/blocks/{block}', [ArticleBlockController::class, 'show'])->name('articles.blocks.show');
        Route::patch('articles/{article}/comments/{comment}', [ArticleCommentController::class, 'update'])->name('articles.comments.update');
        Route::get('articles/{article}/media/{mediaAsset}', [MediaAssetController::class, 'show'])->withoutScopedBindings()->name('articles.media.show');
        Route::get('articles/{article}/cover-image', [ArticleCoverImageController::class, 'show'])->name('articles.cover-image.show');
        Route::delete('articles/{article}/cover-image', [ArticleCoverImageController::class, 'destroy'])->name('articles.cover-image.destroy');

        Route::put('articles/{article}/icon', [ArticleIconController::class, 'update'])
            ->name('articles.icon.update');

        Route::get('articles/{article}/icon', [ArticleIconController::class, 'show'])
            ->name('articles.icon.show');
    });
});
