<!DOCTYPE html>
<html lang="de">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Zugriff erlauben – {{ config('app.name') }}</title>
    @vite(['resources/css/app.css'])
</head>
<body class="min-h-screen bg-background text-foreground">
    <main class="mx-auto flex min-h-screen max-w-lg items-center px-6 py-12">
        <section class="w-full space-y-6 rounded-xl border border-border bg-card p-6 text-card-foreground shadow-sm">
            <div class="space-y-2">
                <h1 class="text-xl font-semibold">Zugriff erlauben?</h1>
                <p class="text-sm text-muted-foreground"><strong>{{ $client->name }}</strong> möchte auf dein Konto {{ $user->email }} zugreifen.</p>
            </div>
            @if (count($scopes) > 0)
                <div class="space-y-2">
                    <p class="text-sm font-medium">Angeforderte Berechtigungen:</p>
                    <ul class="list-disc space-y-1 pl-5 text-sm">
                        @foreach ($scopes as $scope)
                            <li>{{ $scope->description }}</li>
                        @endforeach
                    </ul>
                </div>
            @endif
            <div class="flex flex-wrap gap-3">
                <form method="post" action="{{ route('passport.authorizations.approve') }}">
                    @csrf
                    <input type="hidden" name="state" value="{{ $request->input('state') }}">
                    <input type="hidden" name="client_id" value="{{ $client->getKey() }}">
                    <input type="hidden" name="auth_token" value="{{ $authToken }}">
                    <button class="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground" type="submit">Zugriff erlauben</button>
                </form>
                <form method="post" action="{{ route('passport.authorizations.deny') }}">
                    @csrf
                    @method('DELETE')
                    <input type="hidden" name="state" value="{{ $request->input('state') }}">
                    <input type="hidden" name="client_id" value="{{ $client->getKey() }}">
                    <input type="hidden" name="auth_token" value="{{ $authToken }}">
                    <button class="rounded-md border border-input px-4 py-2 text-sm font-medium hover:bg-accent" type="submit">Ablehnen</button>
                </form>
            </div>
        </section>
    </main>
</body>
</html>
