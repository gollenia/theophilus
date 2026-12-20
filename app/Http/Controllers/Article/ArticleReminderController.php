<?php

namespace App\Http\Controllers\Article;

use App\Http\Controllers\Controller;
use App\Models\Article;
use App\Models\Workspace;
use App\Services\ArticleReminders;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;

class ArticleReminderController extends Controller
{
    public function show(Request $request, Workspace $workspace, Article $article, ArticleReminders $reminders): JsonResponse
    {
        $this->authorizePage($workspace, $article);

        return response()->json(['date' => $reminders->date($request->user(), $article)])->header('Cache-Control', 'private, no-store');
    }

    public function update(Request $request, Workspace $workspace, Article $article, ArticleReminders $reminders): JsonResponse
    {
        $this->authorizePage($workspace, $article);
        $data = $request->validate([
            'date' => ['present', 'nullable', 'date_format:Y-m-d'],
            'timezone' => ['required_with:date', 'timezone'],
        ]);
        $date = $data['date'] === null ? null : CarbonImmutable::parse($data['date'], $data['timezone']);
        if ($date && $date->isBefore(CarbonImmutable::today($date->timezone))) {
            throw ValidationException::withMessages(['date' => 'Bitte wähle heute oder ein späteres Datum.']);
        }
        $reminders->set($request->user(), $article, $date);

        return response()->json(['date' => $data['date']]);
    }

    private function authorizePage(Workspace $workspace, Article $article): void
    {
        abort_unless($workspace->id === $article->workspace_id && ! $article->is_template && $article->collection_id === null, 404);
        Gate::authorize('view', $article);
    }
}
