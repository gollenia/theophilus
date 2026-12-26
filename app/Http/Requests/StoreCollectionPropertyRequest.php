<?php

namespace App\Http\Requests;

use App\Services\Repeater;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class StoreCollectionPropertyRequest extends FormRequest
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
            ...Repeater::rules($this->input('type') === 'repeater', true),
            'multiple' => ['sometimes', in_array($this->input('type'), ['catalog', 'relation', 'select', 'multi_select'], true) ? 'required' : 'prohibited', 'boolean'],
            'catalog_id' => [$this->input('type') === 'catalog' ? 'required' : 'prohibited', 'string', 'max:100'],
            'name' => ['required', 'string', 'max:255'],
            'type' => ['required', 'in:text,catalog,repeater,number,date,historical_date,boolean,select,status,multi_select,tags,relation,email,url,rating,duration,person,location,formula,bible_reference,created_time,last_edited_time,word_count,reading_time'],
            'insert_relative_to' => ['required_with:insert_side', 'integer', 'min:0'],
            'insert_side' => ['required_with:insert_relative_to', 'in:left,right'],
            'show_in_calendar' => ['sometimes', $this->input('type') === 'date' ? 'required' : 'prohibited', 'boolean'],
            'decimal_places' => ['sometimes', $this->input('type') === 'number' ? 'required' : 'prohibited', 'integer', 'between:0,6'],
            'unit' => ['sometimes', in_array($this->input('type'), ['number', 'formula'], true) ? 'nullable' : 'prohibited', 'string', 'max:50'],
            'expression' => ['required_if:type,formula', 'nullable', 'string', 'max:4096'],
            'options' => $this->input('type') === 'repeater' ? ['prohibited'] : ['nullable', 'array'],
            'options.*' => ['required', 'string', 'max:255', 'distinct'],
            'option_colors' => ['nullable', 'array'],
            'option_colors.*' => ['nullable', 'regex:/^(?:#[0-9a-fA-F]{6}|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)$/'],
        ];
    }

    /** @return array<int, callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($this->input('type') === 'select' && ! $this->boolean('multiple') && count($this->input('options', [])) === 0) {
                $validator->errors()->add('options', __('collections.options'));
            }
        }];
    }
}
