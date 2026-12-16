<?php

namespace App\Mcp\Tools;

use App\Mcp\Support\InteractiveSchemaValidator;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;
use Laravel\Mcp\Server\Attributes\Name;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[Name('get_interactive_catalog')]
#[Description('Get the supported json-render interactive block schema, bindings, calculations and example before proposing interactive content.')]
#[IsReadOnly]
class GetInteractiveCatalog extends Tool
{
    public function handle(Request $request, InteractiveSchemaValidator $schema): Response
    {
        return Response::json([
            'schema_version' => 1,
            'description' => 'A self-contained json-render spec rendered locally by Theophilus. Use only the listed components and operations. No arbitrary code, network access or HTML is supported.',
            'usage' => 'Pass the JSON spec as text with format=interactive to create_document or edit_document (append), or insert it in Markdown in a fenced interactive block. To update a block, use edit_document with operation=replace_interactive, its block_id and the complete new JSON spec. Changes remain inbox proposals until approved.',
            'schema' => $schema->schema(),
            'rules' => [
                'The root and every element ID must use letters, numbers or underscores, start with a letter, and occur exactly once in one connected tree. Containers have children; other elements do not.',
                'State keys use the same naming rules. References are absolute paths such as /amount. Each block has independent local state; it is not shared or saved as user data.',
                'Input values use {"$bindState":"/amount"}; expressions use {"$state":"/amount"}. Initial state types must match the input and slider limits.',
                'Calculations use {"$computed":"multiply","args":{"value":{"$state":"/amount"},"factor":2}}. Calculations may be nested. Unary operations require value, binary operations value and factor, and if requires value, whenTrue and whenFalse. Types must match.',
                'For map and filter use args {value, expression, context?}; reduce also requires numeric initial. expression is a JSON-encoded expression using /item and /index, /acc (reduce only), and optional /context. Pass context as an expression, for example {"$state":"/threshold"}. Expressions must return a number or string for map, boolean for filter, and number for reduce. Nested iteration inside the expression is not allowed.',
                'range uses integer value as inclusive start and factor as exclusive end, with at most 100 results. random takes an integer seed as value and returns the same number from 0 to less than 1 for the same seed. pi and e use empty args {}.',
                'Repeat items accepts a state reference or an array expression. Arrays and iteration are limited to 100 items.',
                'For simple flow diagrams combine FlowStep boxes and FlowArrow connectors with Stack, Columns, Text and Divider. FlowStep supports title, optional description, tone and alignment; FlowArrow supports down or right.',
                'FunctionGraph expression is a JSON-encoded expression string; /x is the graph coordinate. SVG supports only the declarative shapes, colors and numeric expressions in the schema.',
                'The spec is limited to 32000 bytes, 32 elements, 20 state keys, eight levels of elements and expressions, and 3000 JSON values. Options and IDs must be unique. Arbitrary SVG, JavaScript and unsafe property names are rejected.',
            ],
            'operations' => [
                'unary' => ['sqrt', 'log', 'log10', 'exp', 'sin', 'cos', 'tan', 'abs', 'not', 'sum', 'average', 'random'],
                'binary' => ['add', 'subtract', 'multiply', 'divide', 'percent', 'pow', 'min', 'max', 'mod', 'round', 'equal', 'notEqual', 'less', 'lessEqual', 'greater', 'greaterEqual', 'and', 'or', 'range'],
                'conditional' => ['if'],
                'collections' => ['map', 'filter', 'reduce'],
                'constants' => ['pi', 'e'],
            ],
            'flow_example' => [
                'root' => 'flow', 'state' => (object) [],
                'elements' => [
                    'flow' => ['type' => 'Stack', 'props' => (object) [], 'children' => ['input', 'arrow', 'indexes']],
                    'input' => ['type' => 'FlowStep', 'props' => ['title' => 'Alle Artikel', 'tone' => 'outline']],
                    'arrow' => ['type' => 'FlowArrow', 'props' => ['direction' => 'down']],
                    'indexes' => ['type' => 'Columns', 'props' => ['columns' => 2], 'children' => ['fulltext', 'vector']],
                    'fulltext' => ['type' => 'FlowStep', 'props' => ['title' => 'Volltextindex', 'description' => 'Ermöglicht Stichwortsuche', 'tone' => 'neutral', 'align' => 'left']],
                    'vector' => ['type' => 'FlowStep', 'props' => ['title' => 'Vektorindex', 'description' => 'Ermöglicht semantische Suche', 'tone' => 'neutral', 'align' => 'left']],
                ],
            ],
            'collection_example' => [
                'root' => 'list',
                'state' => ['count' => 4, 'factor' => 2],
                'elements' => [
                    'list' => ['type' => 'Repeat', 'props' => [
                        'label' => 'Verdoppelte Zahlen',
                        'items' => ['$computed' => 'map', 'args' => [
                            'value' => ['$computed' => 'range', 'args' => ['value' => 0, 'factor' => ['$state' => '/count']]],
                            'context' => ['$state' => '/factor'],
                            'expression' => '{"$computed":"multiply","args":{"value":{"$state":"/item"},"factor":{"$state":"/context"}}}',
                        ]],
                    ]],
                ],
            ],
            'example' => [
                'root' => 'main', 'state' => ['amount' => 5],
                'elements' => [
                    'main' => ['type' => 'Stack', 'props' => (object) [], 'children' => ['slider', 'result']],
                    'slider' => ['type' => 'Slider', 'props' => ['label' => 'Wert', 'min' => 0, 'max' => 10, 'step' => 1, 'value' => ['$bindState' => '/amount']]],
                    'result' => ['type' => 'Result', 'props' => ['label' => 'Doppelt', 'value' => ['$computed' => 'multiply', 'args' => ['value' => ['$state' => '/amount'], 'factor' => 2]]]],
                ],
            ],
        ]);
    }
}
