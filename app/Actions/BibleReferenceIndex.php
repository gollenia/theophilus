<?php

namespace App\Actions;

use App\Models\ArticleDocument;
use Illuminate\Support\Facades\DB;

class BibleReferenceIndex
{
    public function __construct(private ParseBibleReferences $parser) {}

    public function update(ArticleDocument $document): void
    {
        $articleId = $document->article_id;
        $rows = [];
        $walk = function (mixed $node, ?string $blockId = null) use (&$walk, &$rows, $articleId): void {
            if (! is_array($node)) {
                return;
            }
            $blockId = is_string($node['id'] ?? null) ? $node['id'] : $blockId;
            if (in_array($node['type'] ?? null, ['bible_reference', 'bible_text'], true)
                && is_string($node['book'] ?? null) && is_numeric($node['chapter'] ?? null)
                && is_numeric($node['start'] ?? null) && is_numeric($node['end'] ?? null)) {
                $rows[] = ['article_id' => $articleId, 'block_id' => $blockId, 'book' => $node['book'], 'chapter' => (int) $node['chapter'], 'verse_start' => (int) $node['start'], 'verse_end' => (int) $node['end'], 'label' => $node['label'] ?? '', 'translation' => $node['translation'] ?? null];
            }
            foreach ($node['children'] ?? [] as $child) {
                $walk($child, $blockId);
            }
        };
        foreach ($document->content ?? [] as $block) {
            $walk($block);
            if (! is_array($block)) {
                continue;
            }
            $text = '';
            array_walk_recursive($block, function ($value, $key) use (&$text): void {
                if ($key === 'text' && is_string($value)) {
                    $text .= $value;
                }
            });
            foreach ($this->parser->inText($text) as $reference) {
                $rows[] = ['article_id' => $articleId, 'block_id' => is_string($block['id'] ?? null) ? $block['id'] : null, 'book' => $reference['book'], 'chapter' => $reference['chapter'], 'verse_start' => $reference['start'], 'verse_end' => $reference['end'], 'label' => $reference['label'], 'translation' => null];
            }
        }
        DB::table('article_bible_references')->where('article_id', $articleId)->delete();
        foreach (array_chunk($rows, 200) as $chunk) {
            DB::table('article_bible_references')->insert($chunk);
        }
    }
}
