<?php

namespace App\Mcp\Support;

use League\CommonMark\Node\Inline\AbstractInline;

class InlineMathNode extends AbstractInline
{
    public function __construct(public readonly string $expression) {}
}
