<?php

namespace App\Mcp\Support;

use Illuminate\Support\Str;
use InvalidArgumentException;
use League\CommonMark\Environment\Environment;
use League\CommonMark\Extension\CommonMark\CommonMarkCoreExtension;
use League\CommonMark\Extension\CommonMark\Node\Block\BlockQuote;
use League\CommonMark\Extension\CommonMark\Node\Block\FencedCode;
use League\CommonMark\Extension\CommonMark\Node\Block\Heading;
use League\CommonMark\Extension\CommonMark\Node\Block\HtmlBlock;
use League\CommonMark\Extension\CommonMark\Node\Block\IndentedCode;
use League\CommonMark\Extension\CommonMark\Node\Block\ListBlock;
use League\CommonMark\Extension\CommonMark\Node\Block\ThematicBreak;
use League\CommonMark\Extension\CommonMark\Node\Inline\Code;
use League\CommonMark\Extension\CommonMark\Node\Inline\Emphasis;
use League\CommonMark\Extension\CommonMark\Node\Inline\HtmlInline;
use League\CommonMark\Extension\CommonMark\Node\Inline\Image;
use League\CommonMark\Extension\CommonMark\Node\Inline\Link;
use League\CommonMark\Extension\CommonMark\Node\Inline\Strong;
use League\CommonMark\Extension\GithubFlavoredMarkdownExtension;
use League\CommonMark\Extension\Strikethrough\Strikethrough;
use League\CommonMark\Extension\Table\Table;
use League\CommonMark\Extension\Table\TableCell;
use League\CommonMark\Extension\TaskList\TaskListItemMarker;
use League\CommonMark\Node\Block\Paragraph;
use League\CommonMark\Node\Inline\Newline;
use League\CommonMark\Node\Inline\Text;
use League\CommonMark\Node\Node;
use League\CommonMark\Parser\MarkdownParser;

class MarkdownToPlate
{
    public function __construct(private InteractiveSpecValidator $interactive) {}

    /** @return array<string, mixed> */
    public function equation(string $source): array
    {
        if (trim($source) === '' || strlen($source) > 20000) {
            throw new InvalidArgumentException('A LaTeX formula must contain between 1 and 20000 bytes.');
        }

        return ['id' => (string) Str::uuid(), 'type' => 'equation', 'texExpression' => $source, 'children' => [['text' => '']]];
    }

    /** @return list<array<string, mixed>> */
    public function convert(string $markdown): array
    {
        return $this->blocks($this->parse($this->prepareDisplayMath($markdown)));
    }

    public function hasExplicitStructure(string $text): bool
    {
        $prepared = $this->prepareDisplayMath($text);
        if ($prepared !== $text) {
            return true;
        }
        $lines = preg_split('/\R/u', $text) ?: [];
        $walker = $this->parse($text)->walker();
        while ($event = $walker->next()) {
            $node = $event->getNode();
            if ($node instanceof InlineMathNode) {
                return true;
            }
            if ($node instanceof FencedCode && $node->getEndLine() !== null && $node->getStartLine() !== null && $node->getEndLine() > $node->getStartLine()) {
                $closing = $lines[$node->getEndLine() - 1] ?? '';
                $marker = preg_quote($node->getChar(), '/');
                if (preg_match('/^ {0,3}'.$marker.'{'.$node->getLength().',}[ \t]*$/', $closing)) {
                    return true;
                }
            }
        }

        return false;
    }

    /** @param array<mixed> $nodes */
    public function hasMarkdownInTextNodes(array $nodes): bool
    {
        foreach ($nodes as $node) {
            if (! is_array($node)) {
                continue;
            }
            if (($node['type'] ?? null) === 'p' && is_array($node['children'] ?? null)) {
                $text = '';
                foreach ($node['children'] as $child) {
                    if (is_array($child) && is_string($child['text'] ?? null)) {
                        $text .= $child['text'];
                    }
                }
                if ($text !== '' && $this->hasExplicitStructure($text)) {
                    return true;
                }
            }
            if (is_array($node['children'] ?? null) && $this->hasMarkdownInTextNodes($node['children'])) {
                return true;
            }
        }

        return false;
    }

    private function parse(string $markdown): Node
    {
        $environment = new Environment(['html_input' => 'escape', 'allow_unsafe_links' => false, 'max_nesting_level' => 30]);
        $environment->addExtension(new CommonMarkCoreExtension);
        $environment->addExtension(new GithubFlavoredMarkdownExtension);
        $environment->addInlineParser(new InlineMathParser, 200);

        return (new MarkdownParser($environment))->parse($markdown);
    }

    private function prepareDisplayMath(string $markdown): string
    {
        $lines = preg_split('/\R/u', $markdown) ?: [];
        $result = [];
        $fence = null;
        $changed = false;
        for ($i = 0; $i < count($lines); $i++) {
            $line = $lines[$i];
            if ($fence !== null) {
                $result[] = $line;
                if (preg_match('/^ {0,3}'.preg_quote($fence[0], '/').'{'.strlen($fence).',}[ \t]*$/', $line)) {
                    $fence = null;
                }

                continue;
            }
            if (preg_match('/^ {0,3}(`{3,}|~{3,})[^\r\n]*$/', $line, $match)) {
                $fence = $match[1];
                $result[] = $line;

                continue;
            }
            if (preg_match('/^ {0,3}\$\$\s*(.*?)\s*\$\$[ \t]*$/u', $line, $match) && trim($match[1]) !== '') {
                array_push($result, '', '~~~latex', $match[1], '~~~', '');
                $changed = true;

                continue;
            }
            if (preg_match('/^ {0,3}\$\$[ \t]*$/', $line)) {
                $end = $i + 1;
                while ($end < count($lines) && ! preg_match('/^ {0,3}\$\$[ \t]*$/', $lines[$end])) {
                    $end++;
                }
                if ($end < count($lines) && trim(implode("\n", array_slice($lines, $i + 1, $end - $i - 1))) !== '') {
                    $result = [...$result, '', '~~~latex', ...array_slice($lines, $i + 1, $end - $i - 1), '~~~', ''];
                    $changed = true;
                    $i = $end;

                    continue;
                }
            }
            $result[] = $line;
        }

        return $changed ? implode("\n", $result) : $markdown;
    }

    /** @return list<array<string, mixed>> */
    private function blocks(Node $parent, int $indent = 0): array
    {
        $blocks = [];
        foreach ($parent->children() as $node) {
            if ($node instanceof Heading || $node instanceof Paragraph) {
                $blocks[] = ['id' => (string) Str::uuid(), 'type' => $node instanceof Heading ? 'h'.$node->getLevel() : 'p', 'children' => $this->inline($node)];
            } elseif ($node instanceof ListBlock) {
                array_push($blocks, ...$this->blocksForList($node, $indent + 1));
            } elseif ($node instanceof FencedCode && in_array(strtolower($node->getInfoWords()[0] ?? ''), ['latex', 'tex', 'math', 'chemistry'], true)) {
                $blocks[] = $this->equation(rtrim($node->getLiteral(), "\n"));
            } elseif ($node instanceof FencedCode && strtolower($node->getInfoWords()[0] ?? '') === 'interactive') {
                $blocks[] = $this->interactive->block(rtrim($node->getLiteral(), "\n"));
            } elseif ($node instanceof FencedCode && strtolower($node->getInfoWords()[0] ?? '') === 'mermaid') {
                $source = $node->getLiteral();
                $blocks[] = [
                    'id' => (string) Str::uuid(),
                    'type' => 'mermaid',
                    'source' => str_ends_with($source, "\n") ? substr($source, 0, -1) : $source,
                    'children' => [['text' => '']],
                ];
            } elseif ($node instanceof FencedCode || $node instanceof IndentedCode) {
                $lines = explode("\n", rtrim($node->getLiteral(), "\n"));
                $block = ['id' => (string) Str::uuid(), 'type' => 'code_block', 'children' => array_map(fn (string $line): array => ['type' => 'code_line', 'children' => [['text' => $line]]], $lines)];
                if ($node instanceof FencedCode && ($node->getInfoWords()[0] ?? '') !== '') {
                    $block['lang'] = $node->getInfoWords()[0];
                }
                $blocks[] = $block;
            } elseif ($node instanceof BlockQuote) {
                $children = $this->blocks($node);
                $blocks[] = ['id' => (string) Str::uuid(), 'type' => 'blockquote', 'children' => $children ?: [['type' => 'p', 'children' => [['text' => '']]]]];
            } elseif ($node instanceof ThematicBreak) {
                $blocks[] = ['id' => (string) Str::uuid(), 'type' => 'hr', 'children' => [['text' => '']]];
            } elseif ($node instanceof Table) {
                $rows = [];
                foreach ($node->children() as $section) {
                    foreach ($section->children() as $row) {
                        $cells = [];
                        foreach ($row->children() as $cell) {
                            if (! $cell instanceof TableCell) {
                                throw new InvalidArgumentException('Unsupported table structure.');
                            }
                            $cells[] = ['type' => $cell->getType() === TableCell::TYPE_HEADER ? 'th' : 'td', 'children' => [['type' => 'p', 'children' => $this->inline($cell)]]];
                        }
                        $rows[] = ['type' => 'tr', 'children' => $cells];
                    }
                }
                $blocks[] = ['id' => (string) Str::uuid(), 'type' => 'table', 'children' => $rows];
            } elseif ($node instanceof HtmlBlock) {
                throw new InvalidArgumentException('HTML is not supported in Markdown imports.');
            } else {
                throw new InvalidArgumentException('Unsupported Markdown block: '.$node::class);
            }
        }

        return $blocks;
    }

    /** @return list<array<string, mixed>> */
    private function blocksForList(ListBlock $list, int $indent): array
    {
        $blocks = [];
        $number = $list->getListData()->start ?? 1;
        foreach ($list->children() as $item) {
            foreach ($item->children() as $child) {
                if ($child instanceof ListBlock) {
                    array_push($blocks, ...$this->blocksForList($child, $indent + 1));
                } elseif ($child instanceof Paragraph) {
                    $marker = $child->firstChild();
                    $ordered = $list->getListData()->type === ListBlock::TYPE_ORDERED;
                    $blocks[] = [
                        'id' => (string) Str::uuid(), 'type' => 'p', 'indent' => $indent,
                        'listStyleType' => $marker instanceof TaskListItemMarker ? 'todo' : ($ordered ? 'decimal' : 'disc'),
                        ...($ordered && ! $marker instanceof TaskListItemMarker ? ['listStart' => $number] : []),
                        ...($marker instanceof TaskListItemMarker ? ['checked' => $marker->isChecked()] : []),
                        'children' => $this->inline($child),
                    ];
                } else {
                    throw new InvalidArgumentException('Complex list items are not supported.');
                }
            }
            $number++;
        }

        return $blocks;
    }

    /** @param array<string, bool> $marks
     * @return list<array<string, mixed>>
     */
    private function inline(Node $parent, array $marks = []): array
    {
        $leaves = [];
        foreach ($parent->children() as $node) {
            if ($node instanceof TaskListItemMarker) {
                continue;
            }
            if ($node instanceof InlineMathNode) {
                if ($leaves === [] || isset($leaves[array_key_last($leaves)]['type'])) {
                    $leaves[] = ['text' => '', ...$marks];
                }
                $leaves[] = ['type' => 'inline_equation', 'texExpression' => $node->expression, 'children' => [['text' => '', ...$marks]]];
            } elseif ($node instanceof Text || $node instanceof Code) {
                $leaves[] = ['text' => $node->getLiteral(), ...$marks, ...($node instanceof Code ? ['code' => true] : [])];
            } elseif ($node instanceof Newline) {
                $leaves[] = ['text' => "\n", ...$marks];
            } elseif ($node instanceof Strong || $node instanceof Emphasis || $node instanceof Strikethrough) {
                $mark = match (true) {
                    $node instanceof Strong => 'bold', $node instanceof Emphasis => 'italic', default => 'strikethrough'
                };
                array_push($leaves, ...$this->inline($node, [...$marks, $mark => true]));
            } elseif ($node instanceof Image || $node instanceof HtmlInline) {
                throw new InvalidArgumentException('Images and HTML are not supported in Markdown imports.');
            } elseif ($node instanceof Link) {
                $url = $node->getUrl();
                $scheme = parse_url($url, PHP_URL_SCHEME);
                if ($scheme !== null && (! is_string($scheme) || ! in_array(strtolower($scheme), ['http', 'https', 'mailto'], true))) {
                    throw new InvalidArgumentException('The Markdown contains an unsafe link.');
                }
                $leaves[] = ['type' => 'a', 'url' => $url, 'children' => $this->inline($node, $marks)];
            } else {
                throw new InvalidArgumentException('Unsupported Markdown inline element: '.$node::class);
            }
        }

        if ($leaves !== [] && ($leaves[array_key_last($leaves)]['type'] ?? null) === 'inline_equation') {
            $leaves[] = ['text' => '', ...$marks];
        }

        return $leaves ?: [['text' => '', ...$marks]];
    }
}
