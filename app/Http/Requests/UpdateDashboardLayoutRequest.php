<?php

namespace App\Http\Requests;

use App\Models\Workspace;
use Illuminate\Foundation\Http\FormRequest;

class UpdateDashboardLayoutRequest extends FormRequest
{
    public function authorize(): bool
    {
        $workspace = $this->route('workspace');

        return $workspace instanceof Workspace
            ? (bool) $this->user()?->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists()
            : $this->user() !== null;
    }

    /** @return array<string, array<int, string>> */
    public function rules(): array
    {
        return ['full_width' => ['required', 'boolean']];
    }
}
