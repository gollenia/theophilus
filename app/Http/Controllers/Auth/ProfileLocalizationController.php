<?php

namespace App\Http\Controllers\Auth;

use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Validation\Rule;

class ProfileLocalizationController
{
    public function __invoke(Request $request): Response
    {
        $data = $request->validate([
            'locale' => ['required', 'string', Rule::in(config('localization.languages'))],
            'regional_format' => ['required', 'string', Rule::in(config('localization.formats'))],
        ]);
        $request->user()->update($data);

        return response()->noContent();
    }
}
