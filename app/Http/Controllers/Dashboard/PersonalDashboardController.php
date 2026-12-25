<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\PersonalDashboardData;
use App\Actions\ValidateDashboardWidgets;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdatePersonalDashboardRequest;
use App\Models\User;
use App\Services\EditVersion;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class PersonalDashboardController extends Controller
{
    public function update(UpdatePersonalDashboardRequest $request, PersonalDashboardData $data, ValidateDashboardWidgets $validate): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $widgets = $request->validated('widgets');
        $previous = collect($user->dashboard ?? [])->keyBy('id');

        $collections = $validate->collections($data->collections($user), $widgets);
        $articleIds = array_filter(array_column($widgets, 'article_id'));
        $articles = $articleIds ? $data->accessibleArticles($user)->whereKey($articleIds)->pluck('id')->flip() : collect();

        foreach ($widgets as $widget) {
            $maxColumns = ($widget['grid_version'] ?? null) === 3 ? 512 : 12;
            if ($maxColumns < $widget['x'] + $widget['w']) {
                throw ValidationException::withMessages(['widgets' => __('dashboard.position')]);
            }
            $old = $previous->get($widget['id']);
            if ($widget['type'] === 'article') {
                $id = $widget['article_id'] ?? null;
                $unchanged = $old && $old['type'] === 'article' && ($old['article_id'] ?? null) === $id;
                if (! $id || (! $articles->has($id) && ! $unchanged)) {
                    throw ValidationException::withMessages(['widgets' => __('dashboard.document')]);
                }
            }
            if (in_array($widget['type'], ['collection_table', 'map', 'metric', 'chart'], true) || ($widget['type'] === 'countdown' && ($widget['countdown']['source'] ?? null) === 'collection' && ! empty($widget['collection_id']))) {
                $unchanged = $old && $old['type'] === $widget['type']
                    && ($old['collection_id'] ?? null) === ($widget['collection_id'] ?? null)
                    && ($old['property_ids'] ?? []) === ($widget['property_ids'] ?? [])
                    && ($old['metric'] ?? null) === ($widget['metric'] ?? null)
                    && ($old['map'] ?? null) === ($widget['map'] ?? null)
                    && ($old['chart'] ?? null) === ($widget['chart'] ?? null);
                $unchanged = $unchanged && ($old['countdown'] ?? null) === ($widget['countdown'] ?? null);
                $collection = $collections->get($widget['collection_id'] ?? null);
                if (! $collection) {
                    if (! $unchanged) {
                        throw ValidationException::withMessages(['widgets' => __('dashboard.collection')]);
                    }

                    continue;
                }
                try {
                    $validate->validateWidget($collection, $widget);
                } catch (ValidationException $exception) {
                    if (! $unchanged) {
                        throw $exception;
                    }
                }
            }
        }
        DB::transaction(function () use ($user, $request, $widgets) {
            $locked = User::whereKey($user->id)->lockForUpdate()->firstOrFail();
            $request->checkDashboardVersion($locked->dashboard ?? []);
            $locked->forceFill(['dashboard' => $widgets])->save();
            $user->forceFill(['dashboard' => $widgets])->syncOriginalAttribute('dashboard');
        });

        return response()->json(['widgets' => $widgets, 'version' => EditVersion::of($widgets)]);
    }
}
