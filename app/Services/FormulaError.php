<?php

namespace App\Services;

enum FormulaError: string
{
    case Repeater = 'repeater_formula';
    case Syntax = 'syntax';
    case Reference = 'reference';
    case Literal = 'literal';
    case Operator = 'operator';
    case Expression = 'expression';
    case TooLong = 'too_long';
}
