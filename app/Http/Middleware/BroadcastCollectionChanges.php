<?php

namespace App\Http\Middleware;

use App\Events\CollectionUpdated;
use App\Models\Collection;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class BroadcastCollectionChanges
{
    /**
     * Handle an incoming request.
     *
     * @param  Closure(Request): (Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        $response = $next($request);
        $collection = $request->route('collection');

        if ($collection instanceof Collection && ! $request->isMethodSafe() && $response->getStatusCode() < 400) {
            broadcast(new CollectionUpdated($collection->id))->toOthers();
        }

        return $response;
    }
}
