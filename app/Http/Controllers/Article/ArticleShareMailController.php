<?php

namespace App\Http\Controllers\Article;

use App\Http\Controllers\Controller;
use App\Jobs\PrepareSharedArticlePdf;
use App\Jobs\SendSharedArticleMail;
use App\Models\Article;
use App\Models\ArticlePublicShare;
use App\Models\SmtpSettings;
use App\Models\Workspace;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class ArticleShareMailController extends Controller
{
    public function store(Request $request, Workspace $workspace, Article $article): JsonResponse
    {
        abort_unless($article->workspace_id === $workspace->id && ! $article->is_template, 404);
        abort_unless($request->user()->workspaces()->whereKey($workspace->id)->wherePivotIn('role', ['owner', 'editor'])->exists(), 403);
        $data = $request->validate([
            'recipient' => ['required', 'string', 'email', 'max:255'],
            'format' => ['required', Rule::in(['link', 'pdf'])],
        ]);
        if (! SmtpSettings::query()->exists() && in_array(config('mail.default'), ['log', 'array', null], true)) {
            throw ValidationException::withMessages(['mail' => 'Bitte richte zuerst den E-Mail-Versand in den Einstellungen ein.']);
        }
        if ($data['format'] === 'link') {
            $share = ArticlePublicShare::query()->where('article_id', $article->id)->first();
            if (! $share) {
                throw ValidationException::withMessages(['format' => 'Bitte gib zuerst den öffentlichen Link frei.']);
            }
            SendSharedArticleMail::dispatch($article->id, $request->user()->id, $data['recipient'], $share->id)
                ->onConnection('database')->onQueue('default')->afterCommit();
        } else {
            PrepareSharedArticlePdf::dispatch($article->id, $request->user()->id, $data['recipient'])
                ->onConnection('database')->onQueue('pdf')->afterCommit();
        }

        return response()->json(['message' => 'Die E-Mail wurde für den Versand vorgemerkt.'], 202);
    }
}
