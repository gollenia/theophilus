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

        $context = app(LocalizationContext::class);
        if ($user instanceof User) {
            return $context->runFor($user, fn () => $next($request));
        }

        $languages = array_unique([config('localization.default_language'), ...config('localization.languages')]);

        return $context->runFor(null, fn () => $next($request), $request->getPreferredLanguage($languages));
    }
}
