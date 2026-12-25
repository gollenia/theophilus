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
            'expected_columns' => ['present_with:columns', 'array', 'list'],
            'expected_columns.*' => ['integer', 'distinct'],
            'columns' => ['sometimes', 'array', 'list'],
            'columns.*' => ['required', 'integer', 'distinct'],
            'title_column_name' => ['sometimes', 'required', 'string', 'max:255'],
            'column_label' => ['sometimes', 'array:property_id,hidden', 'required_array_keys:property_id,hidden'],
            'column_label.property_id' => ['required_with:column_label', 'integer', 'min:1'],
            'column_label.hidden' => ['required_with:column_label', 'boolean'],
            'column_width' => ['sometimes', 'array:property_id,width'],
            'column_width.property_id' => ['required_with:column_width', 'integer', 'min:0'],
            'column_width.width' => ['required_with:column_width', 'integer', 'min:40', 'max:4000'],
        ];
    }
}
