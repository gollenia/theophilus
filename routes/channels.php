<?php

use App\Models\Article;
use App\Models\Collection;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (string) $user->id === (string) $id;
});

Broadcast::channel('documents.{article}', function (User $user, int $article): bool {
    $document = Article::find($article);

    return $document !== null && $user->can('view', $document);
});

Broadcast::channel('collections.{collection}', function (User $user, int $collection): bool {
    $collection = Collection::find($collection);

    return $collection !== null && $user->workspaces()->whereKey($collection->workspace_id)->exists();
});
