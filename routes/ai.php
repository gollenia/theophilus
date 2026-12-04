<?php

use App\Http\Middleware\EnsureMcpTokenAudience;
use App\Http\Middleware\EnsureUserIsActive;
use App\Mcp\Servers\TheophilusServer;
use Illuminate\Support\Facades\Route;
use Laravel\Mcp\Facades\Mcp;
use Laravel\Passport\Http\Middleware\CheckToken;

Route::middleware('throttle:60,1')->group(function (): void {
    Mcp::oauthRoutes();
});

Mcp::web('/mcp', TheophilusServer::class)
    ->middleware(['auth:api', EnsureUserIsActive::class, CheckToken::using('mcp:use'), EnsureMcpTokenAudience::class, 'throttle:60,1']);
