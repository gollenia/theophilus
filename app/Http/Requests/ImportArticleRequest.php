<?php

namespace App\Http\Requests;

use App\Models\Workspace;
use Illuminate\Foundation\Http\FormRequest;

class ImportArticleRequest extends FormRequest
{
    public function authorize(): bool
    {
        $workspace = $this->route('workspace');

        return $workspace instanceof Workspace && $this->user()?->workspaces()
            ->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists() === true;
    }

    /** @return array<string, list<string>> */
    public function rules(): array
    {
        return [
            'parent_id' => ['required', 'integer'],
            'file' => ['required', 'file', 'max:2048', 'extensions:md,txt'],
        ];
    }
}
