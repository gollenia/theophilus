<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Services\LocalizationContext;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ApplyLocalization
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        return app(LocalizationContext::class)->runFor($user instanceof User ? $user : null, fn () => $next($request));
    }
}
