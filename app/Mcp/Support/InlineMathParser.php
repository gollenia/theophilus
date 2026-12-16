<?php

namespace App\Mcp\Support;

use League\CommonMark\Parser\Inline\InlineParserInterface;
use League\CommonMark\Parser\Inline\InlineParserMatch;
use League\CommonMark\Parser\InlineParserContext;

class InlineMathParser implements InlineParserInterface
{
    public function getMatchDefinition(): InlineParserMatch
    {
        return InlineParserMatch::string('$');
    }

    public function parse(InlineParserContext $inlineContext): bool
    {
        $cursor = $inlineContext->getCursor();
        $previous = $cursor->peek(-1);
        if ($previous !== null && preg_match('/[\pL\pN\\\\$]/u', $previous)) {
            return false;
        }
        if (! preg_match('/^\$(?![\s$])((?:\\\\[^\r\n]|[^$\\\\\r\n])+?)(?<!\s)\$(?![\pL\pN$])/u', $cursor->getRemainder(), $match) || strlen($match[1]) > 20000) {
            return false;
        }
        $cursor->advanceBy(mb_strlen($match[0], 'UTF-8'));
        $inlineContext->getContainer()->appendChild(new InlineMathNode($match[1]));

        return true;
    }
}
