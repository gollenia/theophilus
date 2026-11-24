<?php

namespace App\Http\Requests;

use App\Models\Workspace;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateWorkspaceIconRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $workspace = $this->route('workspace');

        return $workspace instanceof Workspace
            && $this->user()?->workspaces()->whereKey($workspace->id)->wherePivot('role', 'owner')->exists();
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'icon_type' => ['required', 'in:emoji,lucide,upload'],
            'icon' => ['nullable', 'string', 'max:255', 'required_unless:icon_type,upload'],
            'icon_file' => ['nullable', 'file', 'mimetypes:image/png,image/svg+xml', 'max:2048', 'required_if:icon_type,upload'],
        ];
    }
}
