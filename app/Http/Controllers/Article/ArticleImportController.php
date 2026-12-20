<?php

namespace App\Http\Controllers\Article;

use App\Http\Controllers\Controller;
use App\Http\Requests\ImportArticleRequest;
use App\Mcp\Support\MarkdownToPlate;
use App\Models\Article;
use App\Models\Collection;
use App\Models\Workspace;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

class ArticleImportController extends Controller
{
    public function store(ImportArticleRequest $request, Workspace $workspace, MarkdownToPlate $markdown): RedirectResponse
    {
        $parent = $workspace->navigationNodes()->findOrFail($request->integer('parent_id'));
        abort_unless(in_array($parent->navigable_type, [Article::class, Collection::class], true), 422);
        $collection = $parent->navigable_type === Collection::class ? $workspace->collections()->findOrFail($parent->navigable_id) : null;
        $file = $request->file('file');
        if (! $file instanceof UploadedFile) {
            throw ValidationException::withMessages(['file' => 'Die Datei konnte nicht gelesen werden.']);
        }
        $text = $file->get();
        if ($text === false) {
            throw ValidationException::withMessages(['file' => 'Die Datei konnte nicht gelesen werden.']);
        }
        if (! mb_check_encoding($text, 'UTF-8') || str_contains($text, "\0")) {
            throw ValidationException::withMessages(['file' => 'Bitte eine UTF-8-Textdatei auswählen.']);
        }
        $text = str_starts_with($text, "\xEF\xBB\xBF") ? substr($text, 3) : $text;
        try {
            $content = strtolower($file->getClientOriginalExtension()) === 'md'
                ? $markdown->convert($text)
                : ($text === '' ? [] : array_map(fn (string $line): array => ['id' => (string) Str::uuid(), 'type' => 'p', 'children' => [['text' => $line]]], preg_split('/\R/u', $text) ?: [$text]));
        } catch (InvalidArgumentException) {
            throw ValidationException::withMessages(['file' => 'Diese Markdown-Datei enthält Inhalte, die noch nicht importiert werden können, zum Beispiel HTML, Bilder oder unsichere Links.']);
        }
        $title = Str::limit(trim(pathinfo($file->getClientOriginalName(), PATHINFO_FILENAME)), 255, '');
        $article = DB::transaction(function () use ($request, $workspace, $parent, $collection, $title, $content): Article {
            $article = new Article(['title' => $title !== '' ? $title : 'Unbenannt']);
            $article->created_by = $request->user()->id;
            $article->updated_by = $request->user()->id;
            if ($collection) {
                $article->workspace_id = $workspace->id;
                $collection->articles()->save($article);
            } else {
                $workspace->articles()->save($article);
            }
            $article->document()->create(['content' => $content]);
            if ($collection) {
                foreach ($collection->properties()->where('type', 'status')->with(['options' => fn ($query) => $query->where('is_default', true)])->get() as $property) {
                    $option = $property->options->first();
                    if ($option) {
                        $article->propertyValues()->forceCreate(['property_id' => $property->id])->options()->sync([$option->id]);
                    }
                }
            } else {
                $workspace->navigationNodes()->create([
                    'navigable_type' => Article::class,
                    'navigable_id' => $article->id,
                    'parent_id' => $parent->id,
                    'position' => $workspace->navigationNodes()->where('parent_id', $parent->id)->count(),
                ]);
            }

            return $article;
        });

        return redirect()->route('articles.show', [$workspace, $article]);
    }
}
