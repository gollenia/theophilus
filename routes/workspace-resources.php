<?php

use App\Http\Controllers\Article\TemplateController;
use App\Http\Controllers\Collection\ChartDataController;
use App\Http\Controllers\Media\FileFolderController;
use App\Http\Controllers\Media\LibraryNameController;
use App\Http\Controllers\Media\WorkspaceFileController;
use Illuminate\Support\Facades\Route;

Route::get('files', [WorkspaceFileController::class, 'index'])->name('files.index');
Route::get('files/options', [WorkspaceFileController::class, 'options'])->name('files.options');
Route::post('files', [WorkspaceFileController::class, 'store'])->name('files.store');
Route::post('files/folders', [FileFolderController::class, 'store'])->name('files.folders.store');
Route::patch('files/folders/{fileFolder}', [FileFolderController::class, 'update'])->withoutScopedBindings()->name('files.folders.update');
Route::delete('files/folders/{fileFolder}', [FileFolderController::class, 'destroy'])->withoutScopedBindings()->name('files.folders.destroy');
Route::patch('files/{workspaceFile}/name', [LibraryNameController::class, 'file'])->withoutScopedBindings()->name('files.rename');
Route::patch('files/{workspaceFile}/folder', [WorkspaceFileController::class, 'move'])->withoutScopedBindings()->name('files.move');
Route::get('files/{workspaceFile}/download', [WorkspaceFileController::class, 'download'])->withoutScopedBindings()->name('files.download');
Route::delete('files/{workspaceFile}', [WorkspaceFileController::class, 'destroy'])->withoutScopedBindings()->name('files.destroy');

Route::get('chart-data', [ChartDataController::class, 'index'])->name('chart-data.index');
Route::get('chart-data/{collection}', [ChartDataController::class, 'show'])->name('chart-data.show');
Route::get('templates', [TemplateController::class, 'index'])->name('templates.index');
Route::patch('templates/{article}/collection', [TemplateController::class, 'bindCollection'])->name('templates.collection');
Route::post('templates', [TemplateController::class, 'store'])->name('templates.store');
