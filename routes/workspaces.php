<?php

use App\Http\Controllers\Article\ArticleShareController;
use App\Http\Controllers\Dashboard\DashboardLayoutController;
use App\Http\Controllers\Dashboard\PersonalDashboardController;
use App\Http\Controllers\Workspace\WorkspaceController;
use App\Http\Controllers\Workspace\WorkspaceIconController;
use App\Http\Controllers\Workspace\WorkspaceMemberController;
use Illuminate\Support\Facades\Route;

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
