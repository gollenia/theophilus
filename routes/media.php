<?php

use App\Http\Controllers\Media\LibraryNameController;
use App\Http\Controllers\Media\MediaAssetController;
use App\Http\Controllers\Media\MediaFolderController;
use Illuminate\Support\Facades\Route;

Route::get('media', [MediaAssetController::class, 'index'])->name('media.index');
Route::get('media/options', [MediaAssetController::class, 'options'])->name('media.options');
Route::post('media/folders', [MediaFolderController::class, 'store'])->name('media.folders.store');
Route::patch('media/folders/{mediaFolder}', [MediaFolderController::class, 'update'])->name('media.folders.update')->withoutScopedBindings();
Route::delete('media/folders/{mediaFolder}', [MediaFolderController::class, 'destroy'])->name('media.folders.destroy')->withoutScopedBindings();
Route::patch('media/{mediaAsset}/name', [LibraryNameController::class, 'media'])->name('media.rename')->withoutScopedBindings();
Route::patch('media/{mediaAsset}/folder', [MediaAssetController::class, 'move'])->name('media.move')->withoutScopedBindings();
Route::post('media', [MediaAssetController::class, 'upload'])->name('media.upload');
Route::get('media/{mediaAsset}', [MediaAssetController::class, 'preview'])->name('media.preview')->withoutScopedBindings();
Route::delete('media/{mediaAsset}', [MediaAssetController::class, 'destroy'])->name('media.destroy')->withoutScopedBindings();
