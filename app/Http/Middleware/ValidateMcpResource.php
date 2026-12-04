<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ValidateMcpResource
{
    public function handle(Request $request, Closure $next): Response
    {
        if (($request->is('oauth/authorize') || $request->is('oauth/token')) && $request->exists('resource')) {
            $resource = $request->input('resource');
            $expected = rtrim((string) config('app.url'), '/').'/mcp';
            if (! is_string($resource) || $resource !== $expected) {
                return response()->json(['error' => 'invalid_target', 'error_description' => 'Unknown resource.'], 400);
            }
        }

        return $next($request);
    }
}
