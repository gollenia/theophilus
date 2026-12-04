<?php

namespace App\Http\Requests;

use App\Models\Workspace;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCollectionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, mixed>> */
    public function rules(): array
    {
        $workspace = $this->route('workspace');

        return [
            'name' => ['sometimes', 'required', 'string', 'max:255'],
            'default_template_id' => ['sometimes', 'nullable', 'integer', Rule::exists('articles', 'id')
                ->where('workspace_id', $workspace instanceof Workspace ? $workspace->getKey() : null)
                ->where('is_template', true)->whereNull('deleted_at')],
        ];
    }
}
