<?php

namespace App\Http\Controllers\Collection;

use App\Actions\ExtractArticleSearchSegments;
use App\Http\Controllers\Controller;
use App\Models\Collection;
use App\Models\Workspace;
use App\Services\CollectionSmartFill;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use RuntimeException;
use Throwable;

class CollectionSmartFillController extends Controller
{
    private const TYPES = ['text', 'number', 'date', 'select', 'status', 'multi_select'];

    public function store(Request $request, Workspace $workspace, Collection $collection, CollectionSmartFill $smartFill, ExtractArticleSearchSegments $extract): JsonResponse
    {
        abort_unless($collection->workspace_id === $workspace->id, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate(['property_id' => ['required', 'integer'], 'article_ids' => ['required', 'array', 'min:1', 'max:20'], 'article_ids.*' => ['required', 'integer', 'distinct']]);
        $property = $collection->properties()->with('options')->whereKey($data['property_id'])->firstOrFail();
        abort_unless(in_array($property->type, self::TYPES, true), 422, 'Diese Property wird noch nicht unterstützt.');
        $articles = $collection->articles()->where('workspace_id', $workspace->id)->whereIn('id', $data['article_ids'])->with(['document', 'propertyValues.options'])->get();
        abort_unless($articles->count() === count($data['article_ids']), 404);
        $key = $request->user()->openai_api_key;
        if (blank($key)) {
            return response()->json(['message' => 'Bitte hinterlege deinen OpenAI-API-Schlüssel in den Einstellungen.'], 422);
        }
        $eligible = [];
        $revisions = [];
        foreach ($articles as $article) {
            $current = $article->propertyValues->firstWhere('property_id', $property->id);
            if ($current !== null && ($current->value_text !== null || $current->value_number !== null || $current->value_date !== null || $current->value_boolean !== null || $current->options->isNotEmpty())) {
                continue;
            }
            $document = $article->document;
            $segments = $extract->handle($document === null ? [] : ($document->content ?? []));
            $text = trim(implode("\n", array_column($segments, 'plain_text')));
            if ($text === '') {
                continue;
            }
            $eligible[] = ['id' => $article->id, 'title' => mb_substr($article->title, 0, 300), 'text' => mb_substr($text, 0, 8000)];
            $revisions[$article->id] = (int) ($current->revision ?? 0);
        }
        if ($eligible === []) {
            return response()->json(['suggestions' => [], 'skipped' => count($articles)]);
        }
        try {
            $suggestions = $smartFill->suggest($key, $property, $eligible);
        } catch (Throwable $exception) {
            report(new RuntimeException('OpenAI-Anfrage zur Collection konnte nicht verarbeitet werden.'));

            return response()->json(['message' => 'Die Vorschläge konnten nicht erstellt werden. Bitte prüfe deinen API-Schlüssel und versuche es erneut.'], 502);
        }
        $valid = [];
        $optionIds = $property->options->pluck('id')->all();
        foreach ($suggestions as $suggestion) {
            if (! is_array($suggestion) || ! is_int($suggestion['article_id'] ?? null) || ! array_key_exists($suggestion['article_id'], $revisions) || isset($valid[$suggestion['article_id']])) {
                continue;
            }
            $value = $suggestion['value'] ?? null;
            $options = $suggestion['option_ids'] ?? [];
            if (! is_array($options) || count(array_unique($options, SORT_REGULAR)) !== count($options) || array_filter($options, fn ($id): bool => ! is_int($id) || ! in_array($id, $optionIds, true)) !== []) {
                continue;
            }
            if (in_array($property->type, ['select', 'status', 'multi_select'], true)) {
                if ($options === [] || ($property->type !== 'multi_select' && count($options) !== 1)) {
                    continue;
                }
                $value = null;
            } else {
                if (! is_string($value) || trim($value) === '' || mb_strlen($value) > 4000 || $options !== []) {
                    continue;
                }
                if ($property->type === 'number' && (! is_numeric($value) || ! is_finite((float) $value))) {
                    continue;
                }
                if ($property->type === 'date' && Validator::make(['value' => $value], ['value' => ['date_format:Y-m-d']])->fails()) {
                    continue;
                }
                if ($property->type === 'number') {
                    $value = (float) $value;
                }
            }
            $valid[$suggestion['article_id']] = [
                'article_id' => $suggestion['article_id'], 'value' => $value, 'option_ids' => $options,
                'reason' => mb_substr(is_string($suggestion['reason'] ?? null) ? $suggestion['reason'] : '', 0, 400),
                'revision' => $revisions[$suggestion['article_id']],
            ];
        }

        return response()->json(['suggestions' => array_values($valid), 'skipped' => count($articles) - count($eligible)]);
    }
}
