<?php

use App\Http\Controllers\Article\ArticleBlockController;
use App\Http\Controllers\Article\ArticleCommentController;
use App\Http\Controllers\Article\ArticleController;
use App\Http\Controllers\Article\ArticleCoverImageController;
use App\Http\Controllers\Article\ArticleFavoriteController;
use App\Http\Controllers\Article\ArticleIconController;
use App\Http\Controllers\Article\ArticleImportController;
use App\Http\Controllers\Article\ArticlePdfController;
use App\Http\Controllers\Article\ArticlePublicShareController;
use App\Http\Controllers\Article\ArticleReminderController;
use App\Http\Controllers\Article\ArticleShareController;
use App\Http\Controllers\Article\ArticleShareMailController;
use App\Http\Controllers\Article\TemplateController;
use App\Http\Controllers\Editor\AudioTranscriptionController;
use App\Http\Controllers\Editor\SmoothTextController;
use App\Http\Controllers\Editor\TranscriptBlocksController;
use App\Http\Controllers\Media\MediaAssetController;
use App\Http\Controllers\Media\WorkspaceFileController;
use Illuminate\Support\Facades\Route;

Route::get('articles/{article}/changes', [ArticleController::class, 'changes'])->name('articles.changes');
Route::get('articles/{article}/reminder', [ArticleReminderController::class, 'show'])->name('articles.reminder.show');
Route::put('articles/{article}/reminder', [ArticleReminderController::class, 'update'])->name('articles.reminder.update');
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
