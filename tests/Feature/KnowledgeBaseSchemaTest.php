<?php

use Illuminate\Support\Facades\Schema;

test('creates the knowledge base tables', function () {
    $tables = [
        'workspaces', 'workspace_user', 'collections', 'articles', 'article_documents', 'navigation_nodes',
        'properties', 'property_values', 'article_relations', 'article_links',
        'views', 'view_columns',
    ];

    expect(collect($tables)->every(Schema::hasTable(...)))->toBeTrue();
});
