<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateArticleCoverImageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** @return array<string, array<int, string>> */
    public function rules(): array
    {
        return [
            'folder_id' => ['nullable', 'integer'],
            'image' => ['required', 'file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:10240'],
        ];
    }

    /** @return array<string, string> */
    public function messages(): array
    {
        return [
            'image.required' => 'Bitte wähle ein Bild aus.',
            'image.image' => 'Bitte wähle eine gültige Bilddatei aus.',
            'image.mimes' => 'Erlaubt sind JPG, PNG und WebP.',
            'image.max' => 'Das Bild darf höchstens 10 MB groß sein.',
        ];
    }
}
