<?php

namespace App\Services;

use App\Models\Idea;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

class IdeaContent
{
    private const MARKS = ['bold', 'italic', 'underline', 'strikethrough', 'superscript', 'subscript', 'code', 'highlight', 'kbd'];

    /** @param list<mixed> $content */
    public function save(Idea $idea, array $content): void
    {
        $files = $idea->audios()->get()->keyBy('id');
        $lines = [];
        $hasAudio = false;
        $blocks = [];
        foreach ($content as $block) {
            $this->check(is_array($block));
            $type = $block['type'] ?? null;
            $this->check(in_array($type, ['p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'blockquote', 'hr', 'idea_audio'], true));
            $clean = ['type' => $type];
            if (isset($block['id']) && is_string($block['id']) && strlen($block['id']) <= 100) {
                $clean['id'] = $block['id'];
            }
            if ($type === 'idea_audio') {
                $this->check(is_int($block['file_id'] ?? null));
                $file = $files->get($block['file_id']);
                $this->check($file !== null);
                $clean += ['file_id' => $file->id, 'name' => $file->original_name, 'size' => $file->size, 'children' => [['text' => '']]];
                $hasAudio = true;
            } else {
                if (isset($block['listStyleType'])) {
                    $this->check(in_array($block['listStyleType'], ['disc', 'decimal', 'todo', 'circle', 'square', 'lower-alpha', 'lower-roman'], true));
                    $clean['listStyleType'] = $block['listStyleType'];
                }
                foreach (['indent', 'listStart', 'listRestart'] as $key) {
                    if (isset($block[$key]) && is_int($block[$key]) && $block[$key] >= 0 && $block[$key] <= 10000) {
                        $clean[$key] = $block[$key];
                    }
                }
                if (is_bool($block['checked'] ?? null)) {
                    $clean['checked'] = $block['checked'];
                }
                $line = '';
                $clean['children'] = $this->inline($block['children'] ?? null, $line);
                $lines[] = trim($line);
            }
            $blocks[] = $clean;
        }
        $text = trim(implode("\n", $lines));
        $title = Str::limit(Str::before($text, "\n"), 120, '…');
        if ($title === '' && $hasAudio) {
            $created = $idea->created_at->copy();
            $created->locale(app()->getLocale());
            $title = __('library.recording', ['date' => $created->translatedFormat(__('library.recording_date'))]);
        }
        $idea->update([
            'content' => $blocks,
            'plain_text' => $text,
            'has_audio' => $hasAudio,
            'version' => $idea->version + 1,
            'title' => $title,
        ]);
    }

    /** @return list<array<string,mixed>> */
    private function inline(mixed $nodes, string &$text, bool $allowLinks = true): array
    {
        $this->check(is_array($nodes) && array_is_list($nodes) && count($nodes) > 0);
        $result = [];
        foreach ($nodes as $node) {
            $this->check(is_array($node));
            if ($allowLinks && ($node['type'] ?? null) === 'a') {
                $url = $node['url'] ?? null;
                $this->check(is_string($url) && preg_match('~^(https?://|mailto:)~i', $url) === 1);
                $result[] = ['type' => 'a', 'url' => $url, 'children' => $this->inline($node['children'] ?? null, $text, false)];

                continue;
            }
            $this->check(! isset($node['type']) && is_string($node['text'] ?? null));
            $text .= $node['text'];
            $leaf = ['text' => $node['text']];
            foreach (self::MARKS as $mark) {
                if (($node[$mark] ?? false) === true) {
                    $leaf[$mark] = true;
                }
            }
            $result[] = $leaf;
        }

        return $result;
    }

    private function check(bool $valid): void
    {
        if (! $valid) {
            throw ValidationException::withMessages(['content' => __('library.unsupported')]);
        }
    }
}
