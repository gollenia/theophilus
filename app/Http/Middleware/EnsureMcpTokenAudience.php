<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Lcobucci\JWT\Encoding\JoseEncoder;
use Lcobucci\JWT\Token\Parser;
use Lcobucci\JWT\UnencryptedToken;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class EnsureMcpTokenAudience
{
    public function handle(Request $request, Closure $next): Response
    {
        $bearer = $request->bearerToken();
        if (! is_string($bearer) || $bearer === '') {
            abort(401);
        }
        try {
            $token = (new Parser(new JoseEncoder))->parse($bearer);
            if (! $token instanceof UnencryptedToken) {
                abort(401);
            }
            $issuer = rtrim((string) config('app.url'), '/');
            $claims = $token->claims();
            if ($claims->get('iss', null) !== $issuer || ! in_array($issuer.'/mcp', $claims->get('aud', []), true)) {
                abort(401);
            }
        } catch (Throwable) {
            abort(401);
        }

        return $next($request);
    }
}
