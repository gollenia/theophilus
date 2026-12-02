<?php

namespace App\Http\Requests;

use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class StoreCollectionEntryRequest extends FormRequest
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
            'open_after_create' => ['sometimes', 'boolean'],
            'location' => ['sometimes', 'required', 'array'],
            'location.property_id' => ['required_with:location', 'integer'],
            'location.latitude' => ['required_with:location', 'numeric', 'between:-90,90'],
            'location.longitude' => ['required_with:location', 'numeric', 'between:-180,180'],
            'title' => ['sometimes', 'nullable', 'string', 'max:255'],
            'template_id' => ['nullable', 'integer'],
        ];
    }
}
