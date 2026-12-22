<?php

namespace App\Services;

use InvalidArgumentException;
use Throwable;

final class InvalidFormula extends InvalidArgumentException
{
    public function __construct(public readonly FormulaError $reason, ?Throwable $previous = null)
    {
        parent::__construct('Invalid formula: '.$reason->value, 0, $previous);
    }
}
