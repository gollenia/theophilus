<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Database\Connection;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use RuntimeException;
use Throwable;

class MigrateDatabaseToPostgres extends Command
{
    protected $signature = 'database:migrate-postgres {--execute : Daten tatsächlich übertragen}';

    protected $description = 'Überträgt die MariaDB-Datenbank in eine leere PostgreSQL-Datenbank.';

    public function handle(): int
    {
        $source = DB::connection();
        $target = DB::connection('pgsql_migration');
        if (! in_array($source->getDriverName(), ['mysql', 'mariadb'], true) || $target->getDriverName() !== 'pgsql') {
            $this->error('Die aktive Datenbank muss MariaDB/MySQL und das Ziel PostgreSQL sein.');

            return self::FAILURE;
        }

        try {
            $tables = $this->tables($source);
            if ($tables === [] || ! in_array('migrations', $tables, true)) {
                throw new RuntimeException('Die Quelldatenbank enthält kein Theophilus-Schema.');
            }
            if ($this->tables($target) !== []) {
                throw new RuntimeException('Die PostgreSQL-Zieldatenbank ist nicht leer.');
            }
            $this->info(count($tables).' Tabellen gefunden; das PostgreSQL-Ziel ist leer.');
            if (! $this->option('execute')) {
                $this->info('Vorschau abgeschlossen. Mit --execute wird die Übertragung gestartet.');

                return self::SUCCESS;
            }
            if (! app()->environment('testing') && ! app()->isDownForMaintenance()) {
                throw new RuntimeException('Für die Übertragung muss der Wartungsmodus aktiviert sein und die Queue-Worker müssen gestoppt sein.');
            }
            $this->transfer($source, $target, $tables);
        } catch (Throwable $exception) {
            $message = $exception instanceof QueryException ? 'Eine Datenbankabfrage ist fehlgeschlagen.' : $exception->getMessage();
            $this->error('Übertragung fehlgeschlagen: '.$message);

            return self::FAILURE;
        }

        $this->info('Übertragung abgeschlossen. Die Anwendung verwendet weiterhin die bisherige Datenbank.');

        return self::SUCCESS;
    }

    /** @return list<string> */
    private function tables(Connection $connection): array
    {
        $tables = array_column($connection->getSchemaBuilder()->getTables(), 'name');
        sort($tables);

        return $tables;
    }

    /** @param list<string> $tables */
    private function transfer(Connection $source, Connection $target, array $tables): void
    {
        $source->statement('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ');
        $source->statement('SET TRANSACTION READ ONLY');
        $source->beginTransaction();
        try {
            $target->transaction(function () use ($source, $target, $tables): void {
                $target->select('SELECT pg_advisory_xact_lock(?)', [1953009752]);
                if ($this->tables($target) !== []) {
                    throw new RuntimeException('Die PostgreSQL-Zieldatenbank ist nicht mehr leer.');
                }
                if (Artisan::call('migrate', ['--database' => 'pgsql_migration', '--force' => true, '--no-interaction' => true]) !== 0) {
                    throw new RuntimeException('Das PostgreSQL-Schema konnte nicht erstellt werden.');
                }
                $targetTables = array_column($target->getSchemaBuilder()->getTables(), 'name');
                sort($targetTables);
                if ($targetTables !== $tables) {
                    throw new RuntimeException('Die Tabellen der Quell- und Zieldatenbank stimmen nicht überein.');
                }
                $sourceMigrations = $source->table('migrations')->orderBy('migration')->pluck('migration')->all();
                $targetMigrations = $target->table('migrations')->orderBy('migration')->pluck('migration')->all();
                if ($sourceMigrations !== $targetMigrations) {
                    throw new RuntimeException('Der Migrationsstand der Quelldatenbank stimmt nicht mit dieser Anwendungsversion überein.');
                }
                $constraints = $target->select("SELECT c.relname AS table_name, k.conname AS constraint_name FROM pg_constraint k JOIN pg_class c ON c.oid = k.conrelid JOIN pg_namespace n ON n.oid = c.relnamespace WHERE k.contype = 'f' AND NOT k.condeferrable AND n.nspname = current_schema()");
                foreach ($constraints as $constraint) {
                    $target->statement('ALTER TABLE '.$this->quote($constraint->table_name).' ALTER CONSTRAINT '.$this->quote($constraint->constraint_name).' DEFERRABLE INITIALLY DEFERRED');
                }
                $target->statement('SET CONSTRAINTS ALL DEFERRED');
                foreach ($tables as $table) {
                    $target->table($table)->delete();
                }
                foreach ($tables as $table) {
                    $this->copyTable($source, $target, $table);
                }
                $target->statement('SET CONSTRAINTS ALL IMMEDIATE');
                foreach ($constraints as $constraint) {
                    $target->statement('ALTER TABLE '.$this->quote($constraint->table_name).' ALTER CONSTRAINT '.$this->quote($constraint->constraint_name).' NOT DEFERRABLE');
                }
                $this->resetSequences($target);
            });
        } finally {
            $source->rollBack();
        }
    }

    private function copyTable(Connection $source, Connection $target, string $table): void
    {
        $sourceColumns = $source->getSchemaBuilder()->getColumnListing($table);
        $targetColumns = $target->getSchemaBuilder()->getColumnListing($table);
        sort($sourceColumns);
        sort($targetColumns);
        if ($sourceColumns !== $targetColumns) {
            throw new RuntimeException("Die Spalten von {$table} stimmen nicht überein.");
        }
        $types = [];
        foreach ($target->select('SELECT column_name, data_type FROM information_schema.columns WHERE table_schema = current_schema() AND table_name = ?', [$table]) as $column) {
            $types[$column->column_name] = $column->data_type;
        }
        $count = 0;
        foreach ($source->table($table)->cursor() as $row) {
            $data = (array) $row;
            $streams = [];
            try {
                foreach ($data as $column => $value) {
                    if ($value !== null && ($types[$column] ?? null) === 'boolean') {
                        $data[$column] = $value ? 'true' : 'false';
                    }
                    if ($value !== null && ($types[$column] ?? null) === 'bytea') {
                        $stream = fopen('php://temp', 'w+b');
                        if ($stream === false || fwrite($stream, $value) !== strlen($value)) {
                            throw new RuntimeException("Binärdaten in {$table} konnten nicht verarbeitet werden.");
                        }
                        rewind($stream);
                        $streams[] = $stream;
                        $data[$column] = $stream;
                    }
                }
                $target->table($table)->insert($data);
            } finally {
                foreach ($streams as $stream) {
                    fclose($stream);
                }
            }
            $count++;
        }
        if ($target->table($table)->count() !== $count || $source->table($table)->count() !== $count) {
            throw new RuntimeException("Die Anzahl der Datensätze in {$table} stimmt nicht überein.");
        }
        $this->line("{$table}: {$count}");
    }

    private function resetSequences(Connection $target): void
    {
        $columns = $target->select("SELECT table_name, column_name, pg_get_serial_sequence(format('%I.%I', table_schema, table_name), column_name) AS sequence FROM information_schema.columns WHERE table_schema = current_schema() AND (column_default LIKE 'nextval(%' OR is_identity = 'YES')");
        foreach ($columns as $column) {
            $max = $target->table($column->table_name)->max($column->column_name);
            $target->select('SELECT setval(CAST(? AS regclass), ?, ?)', [$column->sequence, $max ?? 1, $max !== null]);
        }
    }

    private function quote(string $identifier): string
    {
        return '"'.str_replace('"', '""', $identifier).'"';
    }
}
