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
        $environment = new Environment(['html_input' => 'escape', 'allow_unsafe_links' => false, 'max_nesting_level' => 30]);
        $environment->addExtension(new CommonMarkCoreExtension);
        $environment->addExtension(new GithubFlavoredMarkdownExtension);
        $document = (new MarkdownParser($environment))->parse($markdown);

        return $this->blocks($document);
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
            if ($node instanceof Text || $node instanceof Code) {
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

        return $leaves ?: [['text' => '', ...$marks]];
    }
}
