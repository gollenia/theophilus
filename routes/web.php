<?php

use App\Http\Controllers\ArticleController;
use App\Http\Controllers\ArticleIconController;
use App\Http\Controllers\ArticleSearchController;
use App\Http\Controllers\ArticleTreeController;
use App\Http\Controllers\CollectionCellController;
use App\Http\Controllers\CollectionController;
use App\Http\Controllers\CollectionEntryController;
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

        Route::resource('collections', CollectionController::class)->only(['store', 'show']);
        Route::post('collections/{collection}/entries', [CollectionEntryController::class, 'store'])->name('collections.entries.store');
        Route::post('collections/{collection}/properties', [CollectionPropertyController::class, 'store'])->name('collections.properties.store');
        Route::post('collections/{collection}/properties/{property}/options', [CollectionPropertyController::class, 'storeOption'])->name('collections.properties.options.store');
        Route::patch('collections/{collection}/properties/{property}', [CollectionPropertyController::class, 'update'])->name('collections.properties.update');
        Route::put('collections/{collection}/properties/{property}/icon', [CollectionPropertyController::class, 'updateIcon'])->name('collections.properties.icon.update');
        Route::put('collections/{collection}/view', [CollectionViewController::class, 'update'])->name('collections.view.update');
        Route::put('collections/{collection}/entries/{article}/properties/{property}', [CollectionCellController::class, 'update'])
            ->withoutScopedBindings()
            ->name('collections.cells.update');

        Route::resource('articles', ArticleController::class)
            ->only(['store', 'show', 'update', 'destroy']);

        Route::put('articles/{article}/icon', [ArticleIconController::class, 'update'])
            ->name('articles.icon.update');

        Route::get('articles/{article}/icon', [ArticleIconController::class, 'show'])
            ->name('articles.icon.show');
    });
});
