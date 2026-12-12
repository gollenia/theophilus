<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Resend, Postmark, AWS, and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'openai' => [
        'transcription_model' => env('OPENAI_TRANSCRIPTION_MODEL', 'gpt-transcribe'),
        'text_model' => env('OPENAI_TEXT_MODEL', 'gpt-6.1-terra'),
        'smart_fill_model' => env('OPENAI_SMART_FILL_MODEL', 'gpt-6.1-terra'),
    ],

    'gotenberg' => [
        'url' => env('GOTENBERG_URL', 'http://gotenberg:3000'),
        'username' => env('GOTENBERG_API_USERNAME', 'theophilus'),
        'password' => env('GOTENBERG_API_PASSWORD'),
    ],

    'nominatim' => ['url' => env('NOMINATIM_URL', 'https://nominatim.openstreetmap.org/search')],
    'bible' => ['url' => env('BIBLE_API_URL', 'http://127.0.0.1:8080')],
    'google_calendar' => [
        'client_id' => env('GOOGLE_CALENDAR_CLIENT_ID'),
        'client_secret' => env('GOOGLE_CALENDAR_CLIENT_SECRET'),
    ],

    'semantic_search' => [
        'url' => env('SEMANTIC_SEARCH_URL', 'http://127.0.0.1:8081'),
        'token' => env('SEMANTIC_SEARCH_TOKEN'),
    ],

];
