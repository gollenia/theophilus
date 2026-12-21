<?php

namespace App\Http\Controllers;

use App\Models\TaskTag;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class TaskTagController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        return response()->json(['data' => TaskTag::query()->where('user_id', $request->user()->id)->orderBy('name')->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $data = $this->validated($request);
        $data['user_id'] = $request->user()->id;

        return response()->json(['data' => TaskTag::query()->create($data)], 201);
    }

    public function update(Request $request, TaskTag $taskTag): JsonResponse
    {
        abort_unless($taskTag->user_id === $request->user()->id, 404);
        $taskTag->update($this->validated($request, $taskTag));

        return response()->json(['data' => $taskTag]);
    }

    public function destroy(Request $request, TaskTag $taskTag): JsonResponse
    {
        abort_unless($taskTag->user_id === $request->user()->id, 404);
        $taskTag->delete();

        return response()->json(null, 204);
    }

    /** @return array{name: string, color: string} */
    private function validated(Request $request, ?TaskTag $tag = null): array
    {
        return $request->validate([
            'name' => ['required', 'string', 'max:255', Rule::unique('tags')->where('user_id', $request->user()->id)->ignore($tag?->id)],
            'icon' => ['sometimes', 'string', 'max:48'],
            'color' => ['required', Rule::in(['default', 'slate', 'gray', 'zinc', 'neutral', 'stone', 'red', 'orange', 'amber', 'yellow', 'lime', 'green', 'emerald', 'teal', 'cyan', 'sky', 'blue', 'indigo', 'violet', 'purple', 'fuchsia', 'pink', 'rose'])],
        ]);
    }
}
