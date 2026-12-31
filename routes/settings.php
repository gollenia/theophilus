<?php

use App\Http\Controllers\Auth\ProfileAvatarController;
use App\Http\Controllers\Settings\McpSettingsController;
use App\Http\Controllers\Settings\OpenAiSettingsController;
use App\Http\Controllers\Settings\SmtpSettingsController;
use App\Http\Controllers\Settings\UserAdministrationController;
use Illuminate\Support\Facades\Route;

Route::get('settings/openai', [OpenAiSettingsController::class, 'index'])->name('settings.openai.index');
Route::put('settings/openai', [OpenAiSettingsController::class, 'update'])->name('settings.openai.update');
Route::delete('settings/openai', [OpenAiSettingsController::class, 'destroy'])->name('settings.openai.destroy');
Route::get('settings/mcp', [McpSettingsController::class, 'index'])->name('settings.mcp.index');
Route::patch('settings/mcp', [McpSettingsController::class, 'personal'])->name('settings.mcp.personal');
Route::put('settings/mcp/{workspace:slug}', [McpSettingsController::class, 'update'])->name('settings.mcp.update');
Route::get('settings/smtp', [SmtpSettingsController::class, 'index'])->name('settings.smtp.index');
Route::put('settings/smtp', [SmtpSettingsController::class, 'update'])->name('settings.smtp.update');
Route::post('settings/smtp/test', [SmtpSettingsController::class, 'test'])->middleware('throttle:5,1')->name('settings.smtp.test');
Route::get('settings/smtp/status', [SmtpSettingsController::class, 'status'])->name('settings.smtp.status');
Route::get('administration/users', [UserAdministrationController::class, 'index'])->name('administration.users.index');
Route::post('administration/users', [UserAdministrationController::class, 'store'])->name('administration.users.store');
Route::get('administration/users/{user}/avatar', [ProfileAvatarController::class, 'showForAdministrator'])->name('administration.users.avatar');
Route::patch('administration/users/{user}', [UserAdministrationController::class, 'update'])->name('administration.users.update');
