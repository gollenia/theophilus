<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
    <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width, initial-scale=1">
        <meta name="csrf-token" content="{{ csrf_token() }}">
        <meta name="reverb-key" content="{{ config('broadcasting.connections.reverb.key') }}">
        <meta name="reverb-host" content="{{ config('reverb.client.host') }}">
        <meta name="reverb-port" content="{{ config('reverb.client.port') }}">
        <meta name="reverb-scheme" content="{{ config('reverb.client.scheme') }}">
        <script>
            document.documentElement.classList.toggle('dark', window.matchMedia('(prefers-color-scheme: dark)').matches);
        </script>

        <link rel="icon" href="/favicon.ico?v=4" sizes="any">
        <link rel="icon" href="/favicon.svg?v=5" type="image/svg+xml">
        <link rel="icon" href="/favicon-hell.svg?v=1" type="image/svg+xml" media="(prefers-color-scheme: dark)">
        <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3">

        @fonts

        @viteReactRefresh
        @vite(['resources/css/app.css', 'resources/js/app.tsx'])
        <x-inertia::head>
            <title>{{ config('app.name', 'Laravel') }}</title>
        </x-inertia::head>
    </head>
    <body class="bg-background font-sans text-foreground antialiased">
        <x-inertia::app />
    </body>
</html>
