<?php

namespace App\Http\Requests;

class UpdatePersonalDashboardRequest extends UpdateWorkspaceDashboardRequest
{
    public function authorize(): bool
    {
        return $this->user() !== null;
    }

    public function rules(): array
    {
        return $this->dashboardRules(null);
    }
}
