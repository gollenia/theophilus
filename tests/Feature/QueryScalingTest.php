<?php

use App\Actions\SortCollectionEntries;
use App\Mcp\Servers\TheophilusServer;
use App\Mcp\Tools\ReadDocument;
use App\Models\Article;
use App\Models\FileFolder;
use App\Models\MediaAsset;
use App\Models\MediaFolder;
use App\Models\OAuthUser;
use App\Models\Task;
use App\Models\TaskSubtask;
use App\Models\TaskTag;
use App\Models\User;
use App\Models\Workspace;
use App\Models\WorkspaceFile;
use App\Services\AdoptSharedArticle;
use App\Services\Catalogs\CatalogRegistry;
use App\Services\CollectionChartData;
use App\Services\DuplicateTreeItem;
use App\Services\EditVersion;
use App\Services\PdfBlockRenderer;
use App\Services\TaskOrdering;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

beforeEach(function () {
    $this->user = User::factory()->create();
    $this->workspace = Workspace::factory()->create(['name' => 'Team', 'slug' => 'team']);
    $this->workspace->members()->attach($this->user, ['role' => 'editor']);
    $this->actingAs($this->user);
});

function measuredQueries(Closure $operation, bool $readsOnly = false): int
{
    DB::flushQueryLog();
    DB::enableQueryLog();
    try {
        $operation();

        return collect(DB::getQueryLog())->filter(fn ($query) => ! $readsOnly || str_starts_with($query['query'], 'select'))->count();
    } finally {
        DB::disableQueryLog();
        DB::flushQueryLog();
    }
}

test('dashboard validation batches access checks and properties across collections', function (bool $personal) {
    $route = $personal ? route('dashboard.update') : route('workspaces.dashboard.update', $this->workspace);
    $widgets = [];
    foreach (range(1, 6) as $index) {
        $collection = $this->workspace->collections()->create(['name' => "Table $index"]);
        $property = $collection->properties()->create(['type' => 'date', 'key' => 'date', 'name' => 'Date']);
        $article = Article::factory()->create(['workspace_id' => $this->workspace->id, 'title' => "Page $index"]);
        $base = ['x' => 0, 'y' => $index, 'w' => 4, 'h' => 16, 'grid_version' => 2];
        $widgets[] = [...$base, 'id' => (string) Str::uuid(), 'type' => 'collection_table', 'collection_id' => $collection->id, 'property_ids' => [$property->id]];
        $widgets[] = [...$base, 'id' => (string) Str::uuid(), 'type' => 'article', 'article_id' => $article->id];
    }
    $save = function (array $items) use ($route, $personal) {
        $version = EditVersion::of(($personal ? $this->user : $this->workspace)->fresh()->dashboard ?? []);

        return measuredQueries(fn () => $this->putJson($route, ['version' => $version, 'widgets' => $items])->assertOk());
    };
    expect($save($widgets))->toBe($save(array_slice($widgets, 0, 2)));

    $widgets[0]['property_ids'] = $widgets[2]['property_ids'];
    $this->putJson($route, ['widgets' => $widgets])->assertUnprocessable();
})->with([true, false]);

test('task tagging and reordering use batched reads and writes', function () {
    $tags = TaskTag::factory()->count(10)->create(['user_id' => $this->user->id])->modelKeys();
    $save = fn (array $ids) => measuredQueries(fn () => $this->postJson(route('tasks.store'), [
        'title' => 'Tagged', 'tag_ids' => $ids,
    ])->assertCreated()->assertJsonCount(count($ids), 'data.tags'));
    expect($save($tags))->toBe($save([$tags[0]]));

    $tasks = Task::factory()->count(10)->create(['user_id' => $this->user->id]);
    $ids = array_reverse($tasks->modelKeys());
    expect(measuredQueries(fn () => TaskOrdering::reorder($tasks->first(), 'list', $ids)))->toBe(2);
    expect(Task::whereKey($ids)->orderBy('list_position')->pluck('id')->all())->toBe($ids);
});

test('collection sorting and copying do not query per field or cell', function () {
    $measurements = [];
    foreach ([1, 6] as $size) {
        $collection = $this->workspace->collections()->create(['name' => "Table $size"]);
        $sorts = [];
        foreach (range(1, $size) as $index) {
            $property = $collection->properties()->create(['type' => 'number', 'name' => "Number $index", 'key' => "n$index"]);
            $sorts[] = ['property_id' => $property->id];
        }
        $collection->load('properties');
        foreach (range(1, $size) as $index) {
            $article = Article::factory()->create(['workspace_id' => $this->workspace->id, 'collection_id' => $collection->id, 'title' => "Row $index"]);
            $article->document()->create(['content' => []]);
            foreach ($collection->properties as $field) {
                $article->propertyValues()->forceCreate(['property_id' => $field->id, 'value_number' => $index]);
            }
        }

        $entries = $collection->articles();
        expect(measuredQueries(fn () => app(SortCollectionEntries::class)->apply($entries, $collection, $sorts)))->toBe(0);
        $measurements[] = measuredQueries(fn () => app(DuplicateTreeItem::class)->collection($collection, $this->user), readsOnly: true);
        $copy = $this->workspace->collections()->latest('id')->firstOrFail();
        expect($copy->articles()->withCount('propertyValues')->get()->sum('property_values_count'))->toBe($size ** 2);
    }
    expect($measurements[1])->toBe($measurements[0]);
});

test('PDF references batch distinct documents and cannot leak between renders', function () {
    $nodes = [];
    foreach (range(1, 6) as $index) {
        $article = Article::factory()->create(['workspace_id' => $this->workspace->id, 'title' => "Page $index"]);
        $article->document()->create(['content' => [['type' => 'p', 'id' => 'target', 'children' => [['text' => "Secret $index"]]]]]);
        $nodes[] = ['type' => 'block_embed', 'url' => '/d/'.$article->public_id.'#b=target'];
    }
    $renderer = app(PdfBlockRenderer::class);
    $render = fn (array $blocks) => measuredQueries(fn () => expect($renderer->render($blocks, $article, $this->user))->toContain('Secret 1', 'Secret '.count($blocks)));
    expect($render($nodes))->toBe($render([$nodes[0]]));
    expect($renderer->render($nodes, $article, User::factory()->create()))->not->toContain('Secret');
});

test('the test environment guards against accidental lazy loading', function () {
    expect(Model::preventsLazyLoading())->toBeTrue();
});

test('folder validation checks the whole ancestor chain in one read', function (string $model, string $route) {
    $parent = null;
    $counts = [];
    foreach (range(1, 8) as $depth) {
        $parent = $model::query()->create(['workspace_id' => $this->workspace->id, 'name' => "Folder $depth", 'parent_id' => $parent?->id]);
        if ($depth === 1 || $depth === 8) {
            $counts[] = measuredQueries(fn () => $this->post(route($route, $this->workspace), [
                'name' => "Child $depth", 'parent_id' => $parent->id,
            ])->assertRedirect()->assertSessionHasNoErrors());
        }
    }
    expect($counts[1])->toBe($counts[0]);
})->with([
    [FileFolder::class, 'files.folders.store'],
    [MediaFolder::class, 'media.folders.store'],
]);

test('copying nested pages preserves positions without reading each child separately', function () {
    $counts = [];
    foreach ([1, 6] as $depth) {
        $page = Article::factory()->create(['title' => 'Root', 'workspace_id' => $this->workspace->id]);
        $node = $this->workspace->navigationNodes()->create(['navigable_type' => Article::class, 'navigable_id' => $page->id]);
        foreach (range(1, $depth) as $position) {
            $child = Article::factory()->create(['title' => "Page $position", 'workspace_id' => $this->workspace->id]);
            $child->document()->create(['content' => []]);
            $node = $this->workspace->navigationNodes()->create([
                'navigable_type' => Article::class, 'navigable_id' => $child->id, 'parent_id' => $node->id, 'position' => $position,
            ]);
        }
        $counts[] = measuredQueries(fn () => app(DuplicateTreeItem::class)->page($page, $this->user), readsOnly: true);
        $copy = $this->workspace->articles()->where('title', 'Root (Kopie)')->latest('id')->firstOrFail();
        $node = $copy->navigationNode;
        foreach (range(1, $depth) as $position) {
            $node = $node->children()->sole();
            expect($node->position)->toBe($position);
        }
    }
    expect($counts[1])->toBe($counts[0]);
});

test('PDF image batches respect saved content for readers outside the workspace', function () {
    $disk = Storage::fake(config('filesystems.content_disk'));
    $page = Article::factory()->create(['title' => 'Page', 'workspace_id' => $this->workspace->id]);
    $assets = MediaAsset::factory()->count(5)->create([
        'workspace_id' => $this->workspace->id, 'article_id' => $page->id, 'uploaded_by' => $this->user->id,
    ]);
    $nodes = [];
    foreach ($assets as $asset) {
        $disk->put($asset->path, "image-$asset->id");
        $nodes[] = ['type' => 'img', 'asset_id' => $asset->id];
    }
    $page->document()->create(['content' => [$nodes[0]]]);
    $renderer = app(PdfBlockRenderer::class);
    $measure = fn (array $images) => measuredQueries(fn () => expect(substr_count($renderer->render($images, $page, $this->user), '<img'))->toBe(count($images)));
    expect($measure($nodes))->toBe($measure([$nodes[0]]));
    $result = $renderer->render($nodes, $page, User::factory()->create());
    expect(substr_count($result, '<img'))->toBe(1);
    expect($result)->toContain(base64_encode('image-'.$assets->first()->id));
});

test('inserting a property updates positions across table views in batches', function () {
    $counts = [];
    foreach ([1, 5] as $size) {
        $collection = $this->workspace->collections()->create(['name' => "Table $size"]);
        $first = $collection->properties()->create(['name' => 'First', 'key' => 'first', 'type' => 'number', 'position' => 0]);
        foreach (range(1, $size) as $index) {
            $view = $collection->views()->create(['workspace_id' => $this->workspace->id, 'name' => "View $index", 'presentation_type' => 'table']);
            $view->columns()->create(['property_id' => $first->id, 'position' => 0]);
        }
        $counts[] = measuredQueries(fn () => $this->post(route('collections.properties.store', [$this->workspace, $collection]), [
            'name' => 'Before', 'type' => 'number', 'insert_relative_to' => $first->id, 'insert_side' => 'left',
        ])->assertRedirect()->assertSessionHasNoErrors());
        $ordered = $collection->properties()->orderBy('position')->pluck('id')->all();
        expect($ordered)->toHaveCount(2)->and($ordered[1])->toBe($first->id);
        foreach ($collection->views()->with('columns')->get() as $view) {
            expect($view->columns->sortBy('position')->pluck('property_id')->all())->toBe($ordered);
        }
    }
    expect($counts[1])->toBe($counts[0]);
});

test('adopting pages batches distinct attached files and images', function () {
    $disk = Storage::fake(config('filesystems.content_disk'));
    $recipient = User::factory()->create();
    $target = Workspace::factory()->create(['name' => 'Target', 'slug' => 'target']);
    $target->members()->attach($recipient, ['role' => 'owner']);
    $counts = [];
    foreach ([1, 5] as $size) {
        $page = Article::factory()->create(['title' => 'Source', 'workspace_id' => $this->workspace->id]);
        $page->shares()->forceCreate([
            'invited_by' => $this->user->id, 'recipient_user_id' => $recipient->id, 'recipient_email' => $recipient->email,
            'permission' => 'view', 'token_hash' => hash('sha256', (string) $page->id), 'accepted_at' => now(),
        ]);
        $nodes = [];
        foreach (range(1, $size) as $index) {
            $attributes = ['workspace_id' => $this->workspace->id, 'uploaded_by' => $this->user->id];
            $image = MediaAsset::factory()->create([...$attributes, 'article_id' => $page->id]);
            $file = WorkspaceFile::factory()->create($attributes);
            $disk->put($image->path, "image $index");
            $disk->put($file->path, "file $index");
            $nodes[] = ['type' => 'img', 'asset_id' => $image->id];
            $nodes[] = ['type' => 'file', 'file_id' => $file->id];
        }
        $page->document()->create(['content' => $nodes]);
        $counts[] = measuredQueries(fn () => app(AdoptSharedArticle::class)->copy($page, $target, $recipient), readsOnly: true);
        $copy = $target->articles()->latest('id')->firstOrFail();
        expect($copy->document->content)->toHaveCount(2 * $size)->not->toBe($nodes);
    }
    expect($counts[1])->toBe($counts[0]);
});

test('deleting a task checks attachment reuse in one batch', function () {
    $disk = Storage::fake('local');
    $keep = Task::factory()->create(['user_id' => $this->user->id]);
    $counts = [];
    foreach ([2, 8] as $size) {
        $task = Task::factory()->create(['user_id' => $this->user->id]);
        foreach (range(1, $size) as $index) {
            $path = "task-attachments/$size-$index.txt";
            $disk->put($path, 'a');
            $attributes = ['path' => $path, 'original_name' => 'file.txt', 'mime_type' => 'text/plain', 'size' => 1];
            $task->attachments()->create($attributes);
            if ($index === 1) {
                $keep->attachments()->create($attributes);
            }
        }
        $counts[] = measuredQueries(fn () => $this->deleteJson(route('tasks.destroy', $task))->assertNoContent());
        $disk->assertExists("task-attachments/$size-1.txt");
        $disk->assertMissing("task-attachments/$size-2.txt");
    }
    expect($counts[1])->toBe($counts[0]);
});

test('task details and compact lists load subtask data with a constant number of queries', function () {
    $counts = [];
    foreach ([2, 20] as $size) {
        $task = Task::factory()->create(['user_id' => $this->user->id]);
        $items = TaskSubtask::factory()->count($size)->create(['task_id' => $task->id]);
        foreach ($items->skip(1) as $item) {
            $item->dependencies()->attach($items->first()->id);
        }
        foreach (['show' => route('tasks.show', $task), 'index' => route('tasks.index')] as $name => $url) {
            $this->getJson($url)->assertOk();
            $counts[$name][] = measuredQueries(fn () => $this->getJson($url)->assertOk());
        }
    }
    foreach ($counts as $measurements) {
        expect($measurements[1])->toBe($measurements[0]);
    }
});

test('collection and chart reads batch distinct catalogs including repeater fields', function (bool $chart) {
    $workspace = $this->workspace;
    $collection = $workspace->collections()->create(['name' => 'Recipes']);
    $collection->views()->create(['workspace_id' => $workspace->id, 'name' => 'All', 'presentation_type' => 'table', 'query_definition' => ['sorts' => []]]);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Recipe']);
    $counts = [];
    foreach (range(1, 10) as $i) {
        $code = "catalog$i";
        $id = DB::table('catalogs')->insertGetId(['workspace_id' => $workspace->id, 'code' => $code, 'name' => $code, 'fields' => '[]']);
        DB::table('catalog_entries')->insert(['catalog_id' => $id, 'code' => 'same', 'names' => json_encode(['en' => "Item $i"]), 'attributes' => '{}']);
        $nested = $i % 2 === 0;
        $config = $nested ? ['fields' => [['key' => 'food', 'type' => 'catalog', 'label' => 'Food', 'catalog_id' => $code]]] : ['catalog_id' => $code];
        $field = $collection->properties()->create(['name' => $code, 'type' => $nested ? 'repeater' : 'catalog', 'key' => $code, 'configuration' => $config]);
        $article->propertyValues()->forceCreate(['property_id' => $field->id, 'value_text' => $nested ? '[{"food":"same"}]' : 'same']);
        if ($i !== 1 && $i !== 10) {
            continue;
        }
        app(CatalogRegistry::class)->reset();
        $counts[] = measuredQueries(function () use ($chart, $collection, $workspace, $code, $field, $i, $nested) {
            if ($chart) {
                $data = app(CollectionChartData::class)->forCollection($collection->fresh());
                $text = $data['entries']->sole()->propertyValues->firstWhere('property_id', $field->id)->value_text;
                expect($nested ? json_decode($text, true)[0]['food'] : $text)->toBe("Item $i");
            } else {
                $this->get(route('collections.show', [$workspace, $collection]))->assertOk()->assertInertia(fn ($page) => $page->where("catalogs.$code.items.same.name", "Item $i"));
            }
        }, readsOnly: true);
    }
    expect($counts[1])->toBe($counts[0]);
})->with(['table' => false, 'chart' => true]);

test('MCP document reads batch target permissions and relation formulas', function (bool $growFormulas) {
    $workspace = $this->user->workspaces()->where('mcp_read_enabled', true)->firstOrFail();
    $oauth = OAuthUser::findOrFail($this->user->id);
    $collection = $workspace->collections()->create(['name' => 'Links']);
    $article = Article::factory()->create(['workspace_id' => $workspace->id, 'collection_id' => $collection->id, 'title' => 'Links']);
    $relation = $collection->properties()->create(['key' => 'links', 'type' => 'relation', 'name' => 'Links']);
    $foreign = Article::factory()->create(['workspace_id' => Workspace::factory()->create(['name' => 'Foreign', 'slug' => 'foreign'])->id, 'title' => 'Hidden target']);
    $article->outgoingRelations()->forceCreate(['property_id' => $relation->id, 'target_article_id' => $foreign->id]);
    $counts = [];
    foreach (range(1, 10) as $i) {
        if ($i === 1 || ! $growFormulas) {
            $target = Article::factory()->create(['workspace_id' => $workspace->id, 'title' => "Visible target $i"]);
            $article->outgoingRelations()->forceCreate(['property_id' => $relation->id, 'target_article_id' => $target->id]);
        }
        if ($i === 1 || $growFormulas) {
            $property = $collection->properties()->create(['key' => "f$i", 'type' => 'formula', 'name' => "Has link $i"]);
            $property->formula()->forceCreate(['expression' => "has_value($relation->id)", 'result_type' => 'boolean']);
        }
        if ($i === 1 || $i === 10) {
            $counts[] = measuredQueries(fn () => TheophilusServer::actingAs($oauth)->tool(ReadDocument::class, ['document_id' => $article->id])
                ->assertOk()->assertSee($target->title)->assertDontSee('Hidden target')->assertSee('"type":"formula","value":true'), readsOnly: true);
        }
    }
    expect($counts[1])->toBe($counts[0]);
})->with(['targets' => false, 'formulas' => true]);
