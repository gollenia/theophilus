<?php

namespace App\Http\Controllers\Dashboard;

use App\Actions\PersonalDashboardData;
use App\Actions\ValidateDashboardWidgets;
use App\Http\Controllers\Controller;
use App\Http\Requests\UpdatePersonalDashboardRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Validation\ValidationException;

class PersonalDashboardController extends Controller
{
    public function update(UpdatePersonalDashboardRequest $request, PersonalDashboardData $data, ValidateDashboardWidgets $validate): JsonResponse
    {
        $user = $request->user();
        abort_unless($user instanceof User, 403);
        $widgets = $request->validated('widgets');
        $previous = collect($user->dashboard ?? [])->keyBy('id');

        foreach ($widgets as $widget) {
            $maxColumns = ($widget['grid_version'] ?? null) === 3 ? 512 : 12;
            if ($maxColumns < $widget['x'] + $widget['w']) {
                throw ValidationException::withMessages(['widgets' => 'Ungültige Rasterposition.']);
            }
            $old = $previous->get($widget['id']);
            if ($widget['type'] === 'article') {
                $id = $widget['article_id'] ?? null;
                $unchanged = $old && $old['type'] === 'article' && ($old['article_id'] ?? null) === $id;
                if (! $id || (! $data->accessibleArticles($user)->whereKey($id)->exists() && ! $unchanged)) {
                    throw ValidationException::withMessages(['widgets' => 'Dokument nicht verfügbar.']);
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
                $collection = $data->collections($user)->whereKey($widget['collection_id'] ?? null)->first();
                if (! $collection) {
                    if (! $unchanged) {
                        throw ValidationException::withMessages(['widgets' => 'Sammlung nicht verfügbar.']);
                    }

                    continue;
                }
                try {
                    $validate->handle($collection->workspace, [$widget]);
                } catch (ValidationException $exception) {
                    if (! $unchanged) {
                        throw $exception;
                    }
                }
            }
        }
        $user->forceFill(['dashboard' => $widgets])->save();

        return response()->json(['widgets' => $widgets]);
    }
}
