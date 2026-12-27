<?php

namespace App\Http\Requests;

use App\Models\Property;
use App\Services\Repeater;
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
            ...Repeater::rules($this->property()?->type === 'repeater', false),
            'removal_version' => ['sometimes', 'string', 'size:64'],
            'multiple' => ['sometimes', in_array($this->property()?->type, ['catalog', 'relation', 'select', 'multi_select'], true) ? 'required' : 'prohibited', 'boolean'],
            'catalog_id' => [$this->property()?->type === 'catalog' ? 'sometimes' : 'prohibited', 'string', 'max:100'],
            'name' => ['required', 'string', 'max:255'],
            'show_in_calendar' => ['sometimes', $this->property()?->type === 'date' ? 'required' : 'prohibited', 'boolean'],
            'decimal_places' => ['sometimes', $this->property()?->type === 'number' ? 'required' : 'prohibited', 'integer', 'between:0,6'],
            'unit' => ['sometimes', in_array($this->property()?->type, ['number', 'formula'], true) ? 'nullable' : 'prohibited', 'string', 'max:50'],
            'expression' => [$this->property()?->type === 'formula' ? 'required' : 'prohibited', 'string', 'max:4096'],
            'options' => $this->property()?->type === 'repeater' ? ['prohibited'] : ['sometimes', 'array'],
            'options.*.id' => ['nullable', 'integer', 'distinct'],
            'options.*.label' => ['required', 'string', 'max:255', 'distinct'],
            'options.*.status_group' => [$this->property()?->type === 'status' ? 'required' : 'prohibited', 'in:todo,in_progress,done'],
            'options.*.is_default' => [$this->property()?->type === 'status' ? 'required' : 'prohibited', 'boolean'],
            'options.*.color' => ['nullable', 'regex:/^(?:#[0-9a-fA-F]{6}|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)$/'],
        ];
    }

    private function property(): ?Property
    {
        $property = $this->route('property');

        return $property instanceof Property ? $property : null;
    }
}
