<?php

namespace App\Actions;

class ExtractArticleSearchSegments
{
    /**
     * @param  array<int, mixed>  $content
     * @return array<int, array{block_id: ?string, heading_path: ?string, plain_text: string}>
     */
    public function handle(array $content): array
    {
        $segments = [];
        $headings = [];

        foreach ($content as $block) {
            if (! is_array($block)) {
                continue;
            }

            $text = $this->text($block);
            if ($text === '') {
                continue;
            }

            $level = $this->headingLevel($block);
            if ($level !== null) {
                $headings = array_slice($headings, 0, $level - 1);
                $headings[$level - 1] = $text;
            }

            foreach ($this->chunks($text) as $chunk) {
                $segments[] = [
                    'block_id' => isset($block['id']) ? (string) $block['id'] : null,
                    'heading_path' => $headings === [] ? null : implode(' / ', $headings),
                    'plain_text' => $chunk,
                ];
            }
        }

        return $segments;
    }

    /** @param array<string, mixed> $node */
    private function text(array $node): string
    {
        $text = isset($node['text']) && is_string($node['text']) ? $node['text'] : '';
        if (($node['type'] ?? null) === 'music' && is_string($node['chordpro'] ?? null)) {
            $text .= ' '.$node['chordpro'];
        }

        foreach ($node['children'] ?? [] as $child) {
            if (is_array($child)) {
                $text .= ' '.$this->text($child);
            }
        }

        return trim((string) preg_replace('/\s+/u', ' ', $text));
    }

    /** @param array<string, mixed> $block */
    private function headingLevel(array $block): ?int
    {
        $type = $block['type'] ?? null;
        if (! is_string($type)) {
            return null;
        }

        if (preg_match('/^h([1-6])$/', $type, $matches) === 1) {
            return (int) $matches[1];
        }

        if ($type === 'heading' && isset($block['level']) && is_int($block['level']) && $block['level'] >= 1 && $block['level'] <= 6) {
            return $block['level'];
        }

        return null;
    }

    /** @return array<int, string> */
    private function chunks(string $text): array
    {
        $words = preg_split('/\s+/u', $text, -1, PREG_SPLIT_NO_EMPTY) ?: [];

        return array_map(
            fn (array $chunk): string => implode(' ', $chunk),
            array_chunk($words, 180),
        );
    }
}
