<?php

use App\Http\Middleware\ApplyLocalization;
use App\Http\Middleware\BroadcastCollectionChanges;
use App\Http\Middleware\EnsureUserIsActive;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\TrustForwardedProto;
use App\Http\Middleware\ValidateMcpResource;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append(TrustForwardedProto::class);
        $middleware->append(ValidateMcpResource::class);
        $isDocumentUpdate = fn (Request $request): bool => in_array($request->method(), ['PATCH', 'PUT'], true)
            && $request->is('workspaces/*/articles/*', 'ideas/items/*')
            && $request->exists('content');
        $isMcpRequest = fn (Request $request): bool => $request->is('mcp');

        $middleware->trimStrings(except: [$isDocumentUpdate, $isMcpRequest]);
        $middleware->convertEmptyStringsToNull(except: [$isDocumentUpdate, $isMcpRequest]);

        $middleware->web(append: [
            ApplyLocalization::class,
            EnsureUserIsActive::class,
            BroadcastCollectionChanges::class,
            HandleInertiaRequests::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*') || $request->expectsJson(),
        );
    })->create();
