<?php

use App\Http\Controllers\CatalogController;
use App\Http\Controllers\Collection\CollectionCellController;
use App\Http\Controllers\Collection\CollectionController;
use App\Http\Controllers\Collection\CollectionDashboardController;
use App\Http\Controllers\Collection\CollectionEntryController;
use App\Http\Controllers\Collection\CollectionIconController;
use App\Http\Controllers\Collection\CollectionMatchingController;
use App\Http\Controllers\Collection\CollectionNavigationController;
use App\Http\Controllers\Collection\CollectionPropertyController;
use App\Http\Controllers\Collection\CollectionSmartFillController;
use App\Http\Controllers\Collection\CollectionViewController;
use Illuminate\Support\Facades\Route;

Route::get('catalogs', [CatalogController::class, 'index'])->name('catalogs.index');
Route::post('catalogs', [CatalogController::class, 'save'])->name('catalogs.save');
Route::patch('catalogs/{code}/icon', [CatalogController::class, 'updateIcon'])->name('catalogs.updateIcon');
Route::get('catalogs/{code}/lookup', [CatalogController::class, 'lookup'])->name('catalogs.lookup');
Route::get('catalogs/{code}/export/{format}', [CatalogController::class, 'export'])->whereIn('format', ['csv', 'json'])->name('catalogs.export');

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
Route::get('collections/{collection}/dashboard', [CollectionDashboardController::class, 'show'])->name('collections.dashboard.show');
Route::put('collections/{collection}/dashboard', [CollectionDashboardController::class, 'update'])->name('collections.dashboard.update');
Route::put('collections/{collection}/dashboard/layout', [CollectionDashboardController::class, 'layout'])->name('collections.dashboard.layout');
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

Route::get('collections/{collection}/matching', [CollectionMatchingController::class, 'show'])->name('collections.matching.show');
Route::put('collections/{collection}/matching', [CollectionMatchingController::class, 'update'])->name('collections.matching.update');
