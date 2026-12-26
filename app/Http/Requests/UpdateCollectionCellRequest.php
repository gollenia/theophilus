<?php

namespace App\Http\Requests;

use App\Models\Property;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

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
            'revision' => ['required', 'integer', 'min:0'],
            'catalog_ids' => ['sometimes', 'array'],
            'catalog_ids.*' => ['string', 'max:100'],
            'only_if_empty' => ['sometimes', 'boolean'],
            'value' => match ($this->property()?->type) {
                'catalog' => ! empty($this->property()->configuration['multiple'])
                    ? ['present', 'nullable', 'array', 'list', 'max:100']
                    : ['present', 'nullable', 'string', 'max:120'],
                'repeater' => ['present', 'nullable', 'array', 'list', 'max:500'],
                'email' => ['nullable', 'string', 'email', 'max:255'],
                'url' => ['nullable', 'string', 'url:http,https', 'max:2048'],
                'rating' => ['nullable', 'integer', 'between:1,5'],
                'duration' => ['nullable', 'integer', 'between:0,5999999'],
                'person' => ['nullable', 'integer', 'min:1'],
                'bible_reference', 'historical_date' => ['nullable', 'string', 'json', 'max:2048'],
                default => ['nullable'],
            },
            ...($this->property()?->type === 'catalog' && ! empty($this->property()->configuration['multiple'])
                ? ['value.*' => ['required', 'string', 'distinct:strict', 'max:120']] : []),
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

    /** @return array<int, callable(Validator): void> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($this->property()?->type === 'historical_date' && $this->input('value') !== null && ! $validator->errors()->has('value')) {
                $date = json_decode($this->input('value'), true);
                if (! is_array($date) || ! is_int($date['year'] ?? null) || ! is_bool($date['approximate'] ?? null) || \Illuminate\Support\Facades\Validator::make(['date' => $date], [
                    'date' => ['required', 'array:year,era,approximate'],
                    'date.year' => ['required', 'integer', 'between:1,9999'],
                    'date.era' => ['required', Rule::in(['bce', 'ce'])],
                    'date.approximate' => ['required', 'boolean'],
                ])->fails()) {
                    $validator->errors()->add('value', __('collections.historical'));
                }
            }
            if ($this->property()?->type !== 'bible_reference' || $this->input('value') === null || $validator->errors()->has('value')) {
                return;
            }
            $reference = json_decode($this->input('value'), true);
            if (! is_array($reference) || \Illuminate\Support\Facades\Validator::make($reference, [
                'translation' => ['required', Rule::in(['sch_esword', 'bsb_esword', 'fra_esword', 'sbl_esword', 'wlc_esword'])],
                'book' => ['required', 'string', 'regex:/^[a-z0-9_-]+$/i', 'max:40'],
                'chapter' => ['required', 'integer', 'between:1,200'],
                'start' => ['required', 'integer', 'between:1,200'],
                'end' => ['required', 'integer', 'between:1,200', 'gte:start'],
                'label' => ['required', 'string', 'max:255'],
            ])->fails()) {
                $validator->errors()->add('value', __('collections.passage'));
            }
        }];
    }

    private function property(): ?Property
    {
        $property = $this->route('property');

        return $property instanceof Property ? $property : null;
    }
}
