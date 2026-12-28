<?php

namespace App\Services;

use App\Actions\DocumentTags;
use App\Models\Article;
use App\Models\MediaAsset;
use App\Models\User;
use App\Policies\ArticlePolicy;
use ChordPro\Formatter\MonospaceFormatter;
use ChordPro\Parser;
use Illuminate\Support\Facades\Storage;
use Throwable;

class PdfBlockRenderer
{
    private const COLORS = ['red' => '#fecaca', 'orange' => '#fed7aa', 'amber' => '#fde68a', 'yellow' => '#fef08a', 'lime' => '#d9f99d', 'green' => '#bbf7d0', 'emerald' => '#a7f3d0', 'teal' => '#99f6e4', 'cyan' => '#a5f3fc', 'sky' => '#bae6fd', 'blue' => '#bfdbfe', 'indigo' => '#c7d2fe', 'violet' => '#ddd6fe', 'purple' => '#e9d5ff', 'fuchsia' => '#f5d0fe', 'pink' => '#fbcfe8', 'rose' => '#fecdd3', 'neutral' => '#e5e5e5'];

    private const CALLOUT_COLORS = ['red' => '#fee2e2', 'orange' => '#ffedd5', 'amber' => '#fef3c7', 'yellow' => '#fef9c3', 'lime' => '#ecfccb', 'green' => '#dcfce7', 'emerald' => '#d1fae5', 'teal' => '#ccfbf1', 'cyan' => '#cffafe', 'sky' => '#e0f2fe', 'blue' => '#dbeafe', 'indigo' => '#e0e7ff', 'violet' => '#ede9fe', 'purple' => '#f3e8ff', 'fuchsia' => '#fae8ff', 'pink' => '#fce7f3', 'rose' => '#ffe4e6', 'neutral' => '#f5f5f5'];

    private const TEXT_COLORS = ['red' => '#991b1b', 'orange' => '#9a3412', 'amber' => '#92400e', 'yellow' => '#854d0e', 'lime' => '#3f6212', 'green' => '#166534', 'emerald' => '#065f46', 'teal' => '#115e59', 'cyan' => '#155e75', 'sky' => '#075985', 'blue' => '#1e40af', 'indigo' => '#3730a3', 'violet' => '#5b21b6', 'purple' => '#6b21a8', 'fuchsia' => '#86198f', 'pink' => '#9d174d', 'rose' => '#9f1239', 'neutral' => '#525252', 'gray' => '#525252'];

    /** @var array<string, string>|null */
    private ?array $icons = null;

    /** @var array<string, list<array{body: string, color: string}>> */
    private array $annotations = [];

    private bool $documentHasMargins = false;

    private bool $documentHasNotes = false;

    private int $renderDepth = 0;

    /** @var array<string, Article> */
    private array $targets = [];

    /** @var array<int, MediaAsset> */
    private array $assets = [];

    /** @var array<int, true> */
    private array $restrictedImages = [];

    /** @var array<string, true> */
    private array $rendering = [];

    /** @param array<array-key, mixed> $nodes */
    public function document(array $nodes, Article $article, User $user): string
    {
        $this->annotations = [];
        foreach ($article->comments()->whereNotNull('annotation_color')->orderBy('id')->get() as $annotation) {
            if (is_string($annotation->block_id)) {
                $this->annotations[$annotation->block_id][] = ['body' => $annotation->body, 'color' => (string) $annotation->annotation_color];
            }
        }

        $this->documentHasNotes = false;
        $this->documentHasMargins = false;
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            $id = $node['id'] ?? null;
            $this->documentHasNotes = $this->documentHasNotes || (is_string($id) && isset($this->annotations[$id]));
            $this->documentHasMargins = $this->documentHasMargins || is_array($node['blockMarker'] ?? null);
        }
        $this->documentHasMargins = $this->documentHasMargins || $this->documentHasNotes;

        try {
            return $this->render(app(DocumentTags::class)->resolveNames($nodes, $article->workspace_id), $article, $user);
        } finally {
            $this->documentHasMargins = false;
            $this->documentHasNotes = false;
        }
    }

    /** @param array<array-key, mixed> $nodes */
    public function render(array $nodes, Article $article, User $user): string
    {
        $this->renderDepth++;
        try {
            if ($this->renderDepth === 1) {
                $this->prepareResources($nodes, $article, $user);
            }
            $html = '';
            $numbered = [];
            foreach ($nodes as $node) {
                if (is_array($node)) {
                    $type = $node['listStyleType'] ?? null;
                    $indent = is_numeric($node['indent'] ?? null) ? (int) $node['indent'] : 1;
                    if (in_array($type, ['decimal', 'decimal-leading-zero'], true)) {
                        $numbered[$indent] = is_numeric($node['listStart'] ?? null) ? (int) $node['listStart'] : (($numbered[$indent] ?? 0) + 1);
                        $node['listStart'] = $numbered[$indent];
                    } elseif ($type === null) {
                        $numbered = [];
                    }
                    $html .= $this->node($node, $article, $user);
                }
            }

            return $html;
        } finally {
            $this->renderDepth--;
            if ($this->renderDepth === 0) {
                $this->targets = $this->assets = $this->rendering = $this->restrictedImages = [];
            }
        }
    }

    /** @param array<array-key, mixed> $node */
    private function node(array $node, Article $article, User $user): string
    {
        if (isset($node['text']) && is_string($node['text'])) {
            return $this->leaf($node);
        }
        $type = is_string($node['type'] ?? null) ? $node['type'] : '';
        $children = $this->render(is_array($node['children'] ?? null) ? $node['children'] : [], $article, $user);
        if (in_array($type, ['audio', 'media_embed', 'video'], true)) {
            return '';
        }
        $body = match ($type) {
            'p' => $this->paragraphWithBibleReferences($node, $children, $article, $user),
            'h1', 'h2', 'h3', 'h4', 'h5', 'h6' => '<'.$type.'>'.$children.'</'.$type.'>',
            'blockquote' => '<blockquote>'.$children.$this->quoteAuthor($node).'</blockquote>',
            'hr' => '<hr>',
            'callout' => $this->callout($node, $children, is_array($node['blockMarker'] ?? null)),
            'tag_label' => $this->escape(is_string($node['label'] ?? null) ? $node['label'] : ''),
            'bible_reference' => $this->bibleReference($node),
            'music' => $this->music($node),
            'code_block' => '<pre class="code">'.$this->escape($this->plainText($node)).'</pre>',
            'img' => $this->image($node, $article),
            'file' => '<p class="muted">Datei: '.$this->escape($node['name'] ?? $node['file_name'] ?? 'Dateianhang').'</p>',
            'ul', 'ol' => '<'.$type.'>'.$children.'</'.$type.'>',
            'li' => '<li>'.$children.'</li>',
            'table' => '<table class="document-table">'.$children.'</table>',
            'tr' => '<tr>'.$children.'</tr>',
            'td', 'th' => '<'.$type.'>'.$children.'</'.$type.'>',
            'a' => $this->link($node, $children),
            'toggle' => '<p><strong>'.$children.'</strong></p>',
            'block_embed' => $this->reference($node, $user),
            'mermaid' => '<p class="muted">Mermaid-Quelltext</p><pre class="code">'.$this->escape($node['source'] ?? '').'</pre>',
            'equation' => '<p class="muted">Formel</p><pre class="code">'.$this->escape($node['texExpression'] ?? '').'</pre>',
            'inline_equation' => $this->escape($node['texExpression'] ?? ''),
            'chart' => $this->chart($node),
            'excalidraw' => '<p class="muted">Zeichnung ist im PDF noch nicht verfügbar.</p>',
            'project_block' => '<p class="muted">Privates Projekt</p>',
            'property_block' => '<p class="muted">Property ist im PDF noch nicht verfügbar.</p>',
            'child_pages' => '<p class="muted">Unterseiten sind im PDF noch nicht verfügbar.</p>',
            default => $children,
        };
        $marker = $node['blockMarker'] ?? null;
        $symbol = is_array($marker) && is_string($marker['icon'] ?? null) ? $this->symbol($marker['icon'], $marker['type'] ?? '', $marker['color'] ?? null) : '';
        $notes = is_string($node['id'] ?? null) ? ($this->annotations[$node['id']] ?? []) : [];
        $reserveMargin = $this->documentHasMargins && $this->renderDepth === 1;
        if ($body !== '' && ($symbol !== '' || $notes !== [] || $reserveMargin)) {
            $margin = $symbol;
            foreach ($notes as $note) {
                $margin .= '<p class="annotation" style="color:'.(self::TEXT_COLORS[$note['color']] ?? '#525252').'">'.$this->escape($note['body']).'</p>';
            }
            $class = $notes !== [] || ($reserveMargin && $this->documentHasNotes) ? ' marker-table-annotated' : '';
            $body = $type === 'callout' && ($symbol !== '' || $notes !== [])
                ? '<table class="marker-table'.$class.'"><tr><td class="marker-content">'.$body.'</td><td class="marker-icon">'.$margin.'</td></tr></table>'
                : '<div class="marker-wrap'.$class.'"><div class="marker-icon">'.$margin.'</div><div class="marker-content">'.$body.'</div></div>';
        }

        return $body;
    }

    /** @param array<array-key, mixed> $node */
    private function quoteAuthor(array $node): string
    {
        $author = is_string($node['author'] ?? null) ? trim($node['author']) : '';

        return $author === '' ? '' : '<p class="muted">— '.$this->escape($author).'</p>';
    }

    /** @param array<array-key, mixed> $node */
    private function leaf(array $node): string
    {
        $text = nl2br($this->escape($node['text']));
        foreach (['bold' => 'strong', 'italic' => 'em', 'underline' => 'u', 'strikethrough' => 's', 'subscript' => 'sub', 'superscript' => 'sup', 'code' => 'code'] as $mark => $tag) {
            if (! empty($node[$mark])) {
                $text = '<'.$tag.'>'.$text.'</'.$tag.'>';
            }
        }
        $color = $node['markerColor'] ?? null;
        if (is_string($color) && isset(self::COLORS[$color])) {
            $text = '<span style="background-color:'.self::COLORS[$color].'">'.$text.'</span>';
        }
        $textColor = $node['color'] ?? null;
        if (is_string($textColor) && preg_match('/^var\(--editor-text-([a-z]+)\)$/', $textColor, $match) && isset(self::TEXT_COLORS[$match[1]])) {
            $text = '<span style="color:'.self::TEXT_COLORS[$match[1]].'">'.$text.'</span>';
        }
        $tagColor = $node['tagColor'] ?? null;
        if (is_string($tagColor) && isset(self::CALLOUT_COLORS[$tagColor])) {
            $text = '<span style="background-color:'.self::CALLOUT_COLORS[$tagColor].';color:'.self::TEXT_COLORS[$tagColor].'">'.$text.'</span>';
        }

        return $text;
    }

    /** @param array<array-key, mixed> $node */
    private function callout(array $node, string $children, bool $marked): string
    {
        $color = is_string($node['backgroundColor'] ?? null) ? $node['backgroundColor'] : 'neutral';
        $icon = is_string($node['icon'] ?? null) ? $node['icon'] : '💡';
        $symbol = $this->symbol($icon, $node['iconType'] ?? 'emoji');

        $background = self::CALLOUT_COLORS[$color] ?? '#f5f5f5';

        $table = '<table class="callout-inner"><tr><td class="callout-icon">'.$symbol.'</td><td>'.$children.'</td></tr></table>';
        if ($marked) {
            return '<table class="callout" style="background-color:'.$background.'"><tr><td>'.$table.'</td></tr></table>';
        }

        return '<div class="callout" style="background-color:'.$background.';border:0.1mm solid '.$background.'">'.$table.'</div>';
    }

    /** @param array<array-key, mixed> $node */
    private function paragraph(array $node, string $children): string
    {
        $type = $node['listStyleType'] ?? null;
        if (! is_string($type)) {
            return '<p>'.$children.'</p>';
        }
        $indent = is_numeric($node['indent'] ?? null) ? max(1, min(5, (int) $node['indent'])) : 1;
        $prefix = match ($type) {
            'decimal', 'decimal-leading-zero' => $this->escape($node['listStart'] ?? 1).'.',
            'todo' => ! empty($node['checked']) ? '☑' : '☐',
            default => '•',
        };

        return '<p style="margin-left:'.($indent * 4).'mm">'.$prefix.' '.$children.'</p>';
    }

    /** @param array<array-key, mixed> $node */
    private function paragraphWithBibleReferences(array $node, string $children, Article $article, User $user): string
    {
        $nodes = is_array($node['children'] ?? null) ? $node['children'] : [];
        $hasEmbeddedBible = collect($nodes)->contains(fn (mixed $child): bool => is_array($child)
            && ($child['type'] ?? null) === 'bible_reference'
            && ($child['display'] ?? null) === 'inline');
        if (! $hasEmbeddedBible) {
            return $this->paragraph($node, $children);
        }

        $html = '';
        $segment = '';
        foreach ($nodes as $child) {
            if (! is_array($child)) {
                continue;
            }
            if (($child['type'] ?? null) === 'bible_reference' && ($child['display'] ?? null) === 'inline') {
                if ($segment !== '') {
                    $html .= $this->paragraph($node, $segment);
                    $segment = '';
                }
                $html .= $this->render([$child], $article, $user);
            } else {
                $segment .= $this->render([$child], $article, $user);
            }
        }
        if ($segment !== '') {
            $html .= $this->paragraph($node, $segment);
        }

        return $html;
    }

    /** @param array<array-key, mixed> $node */
    private function bibleReference(array $node): string
    {
        $label = $this->escape($node['label'] ?? '');
        if (($node['display'] ?? 'popup') !== 'inline') {
            return $label;
        }

        $id = is_string($node['translation'] ?? null) ? $node['translation'] : '';
        $style = match ($id) {
            'wlc_esword' => 'font-family:sblhebrew;font-size:18pt;direction:rtl',
            'sbl_esword' => 'font-family:sblgreek;font-size:14pt',
            default => '',
        };
        $verses = [];
        foreach (is_array($node['verses'] ?? null) ? $node['verses'] : [] as $verse) {
            if (! is_array($verse)) {
                continue;
            }
            $verses[] = '<sup>'.$this->escape($verse['verse'] ?? '').'</sup> '.$this->escape($verse['text'] ?? '');
        }
        $separator = ($node['versePerLine'] ?? false) === true ? '<br>' : ' ';

        return '<div style="'.$style.'">'.implode($separator, $verses).'</div><p style="text-align:right">'.$label.'</p>';

    }

    /** @param array<array-key, mixed> $node */
    private function musicSource(array $node): string
    {
        $source = is_string($node['chordpro'] ?? null) ? $node['chordpro'] : '';
        $plan = $node['arrangement'] ?? null;
        if (! is_array($plan['parts'] ?? null) || ! is_array($plan['order'] ?? null) || ! is_array($plan['metadata'] ?? null)) {
            return $source;
        }

        // The editor stores zero-based ranges, so the PDF uses the same
        // section boundaries without interpreting ChordPro a second time.
        $lines = explode("\n", str_replace("\r\n", "\n", $source));
        $parts = array_column($plan['parts'], null, 'id');
        $output = implode("\n", array_intersect_key($lines, array_flip($plan['metadata'])));
        $cache = [];
        foreach ($plan['order'] as $item) {
            $id = $item['part'] ?? null;
            $part = is_string($id) ? ($parts[$id] ?? null) : null;
            $start = $part['start'] ?? null;
            $end = $part['end'] ?? null;
            if (! is_int($start) || ! is_int($end) || $start < 0 || $end <= $start || $end >= count($lines)) {
                continue;
            }
            $section = $cache[$id] ??= implode("\n", array_slice($lines, $start, $end - $start + 1));
            if (strlen($output) + strlen($section) + 2 > 2_000_000) {
                throw new \LengthException('arrangement_too_large');
            }
            $output .= ($output === '' ? '' : "\n\n").$section;
        }

        return $output;
    }

    /** @param array<array-key, mixed> $node */
    private function music(array $node): string
    {
        try {
            $song = (new Parser)->parse($this->musicSource($node));

            return '<pre class="song">'.$this->escape((new MonospaceFormatter)->format($song)).'</pre>';
        } catch (Throwable) {
            return '<p class="muted">Musikblock konnte nicht dargestellt werden.</p>';
        }
    }

    /** @param array<array-key, mixed> $node */
    private function chart(array $node): string
    {
        $data = $node['manualData'] ?? null;
        if (($node['source'] ?? null) === 'collection' || ! is_array($data) || ! is_array($data['columns'] ?? null) || ! is_array($data['rows'] ?? null)) {
            return '<p class="muted">Diagramm ist im PDF noch nicht verfügbar.</p>';
        }
        $columns = array_values(array_filter($data['columns'], fn ($column): bool => is_array($column) && is_string($column['id'] ?? null)));
        $html = '<p class="muted">Diagrammdaten</p><table class="document-table"><tr><th>Bezeichnung</th>';
        foreach ($columns as $column) {
            $html .= '<th>'.$this->escape($column['label'] ?? '').'</th>';
        }
        $html .= '</tr>';
        foreach ($data['rows'] as $row) {
            if (! is_array($row)) {
                continue;
            }
            $html .= '<tr><td>'.$this->escape($row['name'] ?? '').'</td>';
            foreach ($columns as $column) {
                $html .= '<td>'.$this->escape($row[$column['id']] ?? '').'</td>';
            }
            $html .= '</tr>';
        }

        return $html.'</table>';
    }

    /** @param array<array-key, mixed> $nodes */
    private function prepareResources(array $nodes, Article $article, User $user): void
    {
        $usage = new MediaAssetUsage;
        $assetIds = $usage->ids($nodes);
        $workspaceIds = [$article->workspace_id];
        $pending = $this->references($nodes);
        $seen = [];
        while ($pending) {
            $ids = array_diff_key($pending, $seen);
            if ($ids) {
                $this->targets += ArticlePolicy::viewableBy($user)->whereIn('public_uuid', array_keys($ids))
                    ->with('document')->get()->keyBy('public_uuid')->all();
            }
            $next = [];
            foreach ($pending as $uuid => $blocks) {
                $target = $this->targets[$uuid] ?? null;
                $seen[$uuid] = ($seen[$uuid] ?? []) + $blocks;
                if (! $target) {
                    continue;
                }
                $workspaceIds[] = $target->workspace_id;
                foreach ($target->document->content ?? [] as $block) {
                    if (! is_array($block) || ! isset($blocks[$block['id'] ?? '']) || in_array($block['type'] ?? null, ['block_embed', 'child_pages', 'project_block'], true)) {
                        continue;
                    }
                    array_push($assetIds, ...$usage->ids([$block]));
                    foreach ($this->references([$block]) as $id => $references) {
                        $next[$id] = ($next[$id] ?? []) + $references;
                    }
                }
            }
            $pending = [];
            foreach ($next as $id => $references) {
                $remaining = array_diff_key($references, $seen[$id] ?? []);
                if ($remaining) {
                    $pending[$id] = $remaining;
                }
            }
        }
        if ($assetIds) {
            $this->assets = MediaAsset::query()->whereIn('workspace_id', array_unique($workspaceIds))
                ->whereKey(array_unique($assetIds))->get()->keyBy('id')->all();
            if (! $user->workspaces()->whereKey($article->workspace_id)->exists()) {
                $saved = $usage->ids($article->document()->first()->content ?? []);
                foreach ($this->assets as $id => $asset) {
                    if ($asset->workspace_id === $article->workspace_id && $asset->uploaded_by !== $user->id && ! in_array($id, $saved, true)) {
                        $this->restrictedImages[$id] = true;
                    }
                }
            }
        }
    }

    /**
     * @param  array<array-key, mixed>  $nodes
     * @return array<string, array<string, true>>
     */
    private function references(array $nodes): array
    {
        $references = [];
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (($node['type'] ?? null) === 'block_embed' && ($reference = $this->parseReference($node))) {
                [$uuid, $blockId] = $reference;
                $references[$uuid][$blockId] = true;
            }
            if (is_array($node['children'] ?? null)) {
                foreach ($this->references($node['children']) as $uuid => $blocks) {
                    $references[$uuid] = ($references[$uuid] ?? []) + $blocks;
                }
            }
        }

        return $references;
    }

    /**
     * @param  array<array-key, mixed>  $node
     * @return array{string, string}|null
     */
    private function parseReference(array $node): ?array
    {
        $url = is_string($node['url'] ?? null) ? $node['url'] : '';
        $parts = parse_url($url);
        $appHost = parse_url((string) config('app.url'), PHP_URL_HOST);
        if (! is_array($parts) || (isset($parts['host']) && $parts['host'] !== $appHost)
            || ! preg_match('~^/d/([A-Za-z0-9_-]{22})/?$~', $parts['path'] ?? '', $matches)
            || ! str_starts_with($parts['fragment'] ?? '', 'b=')) {
            return null;
        }
        $uuid = ArticlePublicId::decode($matches[1]);

        return $uuid ? [$uuid, rawurldecode(substr($parts['fragment'], 2))] : null;
    }

    /** @param array<array-key, mixed> $node */
    private function reference(array $node, User $user): string
    {
        [$uuid, $blockId] = $this->parseReference($node) ?? [null, null];
        $target = $this->targets[$uuid] ?? null;
        $key = $uuid.'#'.$blockId;
        if (! $target || isset($this->rendering[$key])) {
            return '<p class="muted">Eingebundener Block ist nicht verfügbar.</p>';
        }
        $content = $target->document->content ?? [];
        foreach ($content as $block) {
            if (is_array($block) && ($block['id'] ?? null) === $blockId && ! in_array($block['type'] ?? null, ['block_embed', 'child_pages', 'project_block'], true)) {
                $design = $node['referenceDesign'] ?? 'seamless';
                if ($design === 'link') {
                    $href = route('public-articles.show', $target->public_id).'#b='.rawurlencode($blockId);

                    return '<p><a href="'.$this->escape($href).'">'.$this->escape($target->title ?: 'Blockverweis').'</a></p>';
                }
                $this->rendering[$key] = true;
                try {
                    $body = $this->node($block, $target, $user);
                } finally {
                    unset($this->rendering[$key]);
                }

                return $design === 'accordion'
                    ? '<div class="reference"><p><strong>'.$this->escape($target->title ?: 'Blockverweis').'</strong></p>'.$body.'</div>'
                    : $body;
            }
        }

        return '<p class="muted">Eingebundener Block ist nicht verfügbar.</p>';
    }

    /** @param array<array-key, mixed> $node */
    private function image(array $node, Article $article): string
    {
        $assetId = $node['asset_id'] ?? null;
        if (! is_numeric($assetId)) {
            return '<p class="muted">Bild nicht verfügbar.</p>';
        }
        $asset = $this->assets[(int) $assetId] ?? null;
        if (! $asset || $asset->workspace_id !== $article->workspace_id || (! $this->rendering && isset($this->restrictedImages[$asset->id]))) {
            return '<p class="muted">Bild nicht verfügbar.</p>';
        }
        if (! in_array($asset->mime_type, ['image/png', 'image/jpeg', 'image/gif', 'image/webp'], true) || ! Storage::disk(config('filesystems.content_disk'))->exists($asset->path)) {
            return '<p class="muted">Bild nicht verfügbar.</p>';
        }
        $bytes = Storage::disk(config('filesystems.content_disk'))->get($asset->path);
        if (! is_string($bytes)) {
            return '<p class="muted">Bild nicht verfügbar.</p>';
        }

        return '<p><img style="max-width:100%" src="data:'.$asset->mime_type.';base64,'.base64_encode($bytes).'" alt="'.$this->escape($node['alt'] ?? '').'"></p>';
    }

    /** @param array<array-key, mixed> $node */
    private function link(array $node, string $children): string
    {
        $url = is_string($node['url'] ?? null) ? $node['url'] : '';

        return preg_match('~\Ahttps?://~i', $url) ? '<a href="'.$this->escape($url).'">'.$children.'</a>' : $children;
    }

    private function symbol(string $icon, mixed $type, mixed $color = null): string
    {
        if ($type === 'emoji') {
            return '<span class="emoji">'.$this->escape($icon).'</span>';
        }
        if ($type !== 'lucide') {
            return '';
        }
        $this->icons ??= json_decode((string) file_get_contents(resource_path('views/pdf/lucide-icons.json')), true) ?: [];

        $svg = $this->icons[$icon] ?? '';
        $hex = is_string($color) ? (self::TEXT_COLORS[$color] ?? '#525252') : '#525252';

        return str_replace('#525252', $hex, $svg);
    }

    /** @param array<array-key, mixed> $node */
    private function plainText(array $node): string
    {
        if (is_string($node['text'] ?? null)) {
            return $node['text'];
        }
        $result = [];
        foreach (is_array($node['children'] ?? null) ? $node['children'] : [] as $child) {
            if (is_array($child)) {
                $result[] = $this->plainText($child);
            }
        }

        return implode(($node['type'] ?? null) === 'code_block' ? "\n" : '', $result);
    }

    private function escape(mixed $value): string
    {
        return htmlspecialchars(is_scalar($value) ? (string) $value : '', ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
    }
}
