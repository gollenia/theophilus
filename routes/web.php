<?php

use App\Http\Controllers\ArticleController;
use App\Http\Controllers\ArticleCoverImageController;
use App\Http\Controllers\ArticleIconController;
use App\Http\Controllers\ArticleSearchController;
use App\Http\Controllers\ArticleTreeController;
use App\Http\Controllers\CollectionCellController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\CollectionEntryController;
use App\Http\Controllers\CollectionIconController;
use App\Http\Controllers\CollectionPropertyController;
use App\Http\Controllers\CollectionViewController;
use App\Http\Controllers\LocationSearchController;
use App\Http\Controllers\WorkspaceController;
use App\Http\Controllers\WorkspaceIconController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::redirect('/', '/workspaces');

Route::middleware('auth')->group(function () {
    Route::get('profile', fn () => Inertia::render('profile/edit', [
        'workspaces' => request()->user()->workspaces()->orderBy('name')->get(['workspaces.id', 'name', 'slug']),
    ]))->name('profile.edit');

    Route::resource('workspaces', WorkspaceController::class)
        ->only(['index', 'store', 'show', 'update', 'destroy'])
        ->parameters(['workspaces' => 'workspace'])
        ->scoped(['workspace' => 'slug']);

    Route::put('workspaces/{workspace:slug}/icon', [WorkspaceIconController::class, 'update'])
        ->name('workspaces.icon.update');

    Route::get('workspaces/{workspace:slug}/icon', [WorkspaceIconController::class, 'show'])
        ->name('workspaces.icon.show');

    Route::scopeBindings()->prefix('workspaces/{workspace:slug}')->group(function () {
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
        Route::post('collections/{collection}/view', [CollectionViewController::class, 'store'])->name('collections.view.store');
        Route::put('collections/{collection}/view', [CollectionViewController::class, 'update'])->name('collections.view.update');
        Route::delete('collections/{collection}/view', [CollectionViewController::class, 'destroy'])->name('collections.view.destroy');
        Route::patch('collections/{collection}/view/name', [CollectionViewController::class, 'rename'])->name('collections.view.rename');
        Route::patch('collections/{collection}/view/icon', [CollectionViewController::class, 'icon'])->name('collections.view.icon');
        Route::put('collections/{collection}/entries/{article}/properties/{property}', [CollectionCellController::class, 'update'])
            ->withoutScopedBindings()
            ->name('collections.cells.update');

        Route::post('articles/{article}/duplicate', [ArticleController::class, 'duplicate'])->name('articles.duplicate');
        Route::resource('articles', ArticleController::class)
            ->only(['store', 'show', 'update', 'destroy']);

        Route::post('articles/{article}/cover-image', [ArticleCoverImageController::class, 'store'])->name('articles.cover-image.store');
        Route::get('articles/{article}/cover-image', [ArticleCoverImageController::class, 'show'])->name('articles.cover-image.show');
        Route::delete('articles/{article}/cover-image', [ArticleCoverImageController::class, 'destroy'])->name('articles.cover-image.destroy');

        Route::put('articles/{article}/icon', [ArticleIconController::class, 'update'])
            ->name('articles.icon.update');

        Route::get('articles/{article}/icon', [ArticleIconController::class, 'show'])
            ->name('articles.icon.show');
    });
});
