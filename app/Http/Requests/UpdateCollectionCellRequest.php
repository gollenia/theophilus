<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateCollectionCellRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'value' => $this->route('property')?->type === 'email' ? ['nullable', 'string', 'email', 'max:255'] : ['nullable'],
            'location' => ['nullable', 'array'],
            'location.label' => ['required_with:location', 'string', 'max:1000'],
            'location.latitude' => ['required_with:location', 'numeric', 'between:-90,90'],
            'location.longitude' => ['required_with:location', 'numeric', 'between:-180,180'],
            'article_ids' => ['sometimes', 'array'],
            'article_ids.*' => ['required', 'integer', 'distinct'],
            'option_ids' => ['sometimes', 'array'],
            'option_ids.*' => ['required', 'integer', 'distinct'],
            'option_id' => ['nullable', 'integer', Rule::exists('property_options', 'id')],
        ];
    }
}
