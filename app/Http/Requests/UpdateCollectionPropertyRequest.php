<?php

namespace App\Http\Requests;

use App\Models\Property;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UpdateCollectionPropertyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, ValidationRule|array<mixed>|string> */
    public function rules(): array
    {
        return [
            'name' => ['required', 'string', 'max:255'],
            'decimal_places' => ['sometimes', $this->property()?->type === 'number' ? 'required' : 'prohibited', 'integer', 'between:0,6'],
            'unit' => ['sometimes', in_array($this->property()?->type, ['number', 'formula'], true) ? 'nullable' : 'prohibited', 'string', 'max:50'],
            'expression' => [$this->property()?->type === 'formula' ? 'required' : 'prohibited', 'string', 'max:4096'],
            'options' => ['sometimes', 'array'],
            'options.*.id' => ['nullable', 'integer', 'distinct'],
            'options.*.label' => ['required', 'string', 'max:255', 'distinct'],
            'options.*.color' => ['nullable', 'regex:/^#[0-9a-fA-F]{6}$/'],
        ];
    }

    private function property(): ?Property
    {
        $property = $this->route('property');

        return $property instanceof Property ? $property : null;
    }
}
