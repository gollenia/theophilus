<?php

use Illuminate\Support\Facades\Schema;

test('creates the article shares table', function () {
    expect(Schema::hasTable('article_shares'))->toBeTrue();
});
