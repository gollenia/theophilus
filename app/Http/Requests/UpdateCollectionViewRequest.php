<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateCollectionViewRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        return [
            'sorts' => ['sometimes', 'array'],
            'sorts.*.property_id' => ['required', 'integer', 'min:0', 'distinct'],
            'sorts.*.direction' => ['required', 'in:asc,desc'],
            'columns' => ['sometimes', 'array'],
            'columns.*' => ['required', 'integer', 'distinct'],
        ];
    }
}
