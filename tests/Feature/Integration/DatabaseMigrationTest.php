<?php

use Illuminate\Support\Facades\DB;

test('database migration refuses an unsupported source', function () {
    $this->artisan('database:migrate-postgres', ['--execute' => true])
        ->expectsOutputToContain('aktive Datenbank muss MariaDB/MySQL')
        ->assertFailed();
});

test('database migration preserves documents, binary data and sequences and refuses a populated target', function () {
    if (env('MIGRATION_TEST_SOURCE_HOST') !== 'codex-theophilus-migration-source'
        || env('MIGRATION_TEST_TARGET_HOST') !== 'codex-theophilus-migration-target') {
        $this->markTestSkipped('Isolated MariaDB and PostgreSQL test containers are not configured.');
    }

    config([
        'database.connections.migration_test_source' => [
            'driver' => 'mariadb', 'host' => env('MIGRATION_TEST_SOURCE_HOST'), 'port' => 3306,
            'database' => 'theophilus_test', 'username' => 'theophilus_test', 'password' => 'local_test_only',
            'charset' => 'utf8mb4', 'collation' => 'utf8mb4_unicode_ci', 'prefix' => '', 'strict' => true,
        ],
        'database.connections.pgsql_migration' => [
            'driver' => 'pgsql', 'host' => env('MIGRATION_TEST_TARGET_HOST'), 'port' => 5432,
            'database' => 'theophilus_test', 'username' => 'theophilus_test', 'password' => 'local_test_only',
            'charset' => 'utf8', 'prefix' => '', 'search_path' => 'public', 'sslmode' => 'prefer',
        ],
    ]);
    DB::setDefaultConnection('migration_test_source');
    $source = DB::connection('migration_test_source');
    $target = DB::connection('pgsql_migration');

    try {
        expect($target->getSchemaBuilder()->getTables())->toBeEmpty();
        $this->artisan('database:migrate-postgres')->assertSuccessful();
        expect($target->getSchemaBuilder()->getTables())->toBeEmpty();
        $source->statement('CREATE TABLE migration_test_extra (id INT NOT NULL PRIMARY KEY)');
        try {
            $this->artisan('database:migrate-postgres', ['--execute' => true])->assertFailed();
            expect($target->getSchemaBuilder()->getTables())->toBeEmpty();
        } finally {
            $source->statement('DROP TABLE migration_test_extra');
        }
        $this->artisan('database:migrate-postgres', ['--execute' => true])->assertSuccessful();
        expect($target->table('users')->where('email', 'migration@example.test')->value('name'))->toBe('Änne Test');
        expect(json_decode($target->table('article_documents')->value('content'), true)[0]['children'][0]['text'])->toBe('Grüße 🐘');
        $embedding = $target->table('article_search_embeddings')->where('model', 'test')->value('embedding');
        expect(bin2hex(stream_get_contents($embedding)))->toBe('00ff4200');
        expect((int) $target->selectOne("SELECT nextval(pg_get_serial_sequence('users', 'id')) AS id")->id)
            ->toBeGreaterThan((int) $source->table('users')->max('id'));
        $this->artisan('database:migrate-postgres', ['--execute' => true])->assertFailed();
        expect($target->table('users')->where('email', 'migration@example.test')->count())->toBe(1);
    } finally {
        DB::setDefaultConnection('sqlite');
    }
});
