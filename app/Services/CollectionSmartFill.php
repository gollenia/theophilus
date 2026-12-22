<?php

namespace App\Services;

use App\Models\Property;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Ai\Ai;
use Laravel\Ai\Attributes\Strict;
use Laravel\Ai\Contracts\Agent;
use Laravel\Ai\Contracts\HasStructuredOutput;
use Laravel\Ai\Promptable;
use RuntimeException;

#[Strict]
class CollectionSmartFill implements Agent, HasStructuredOutput
{
    use Promptable;

    public function instructions(): string
    {
        return __('collections.instructions');
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'suggestions' => $schema->array()->items($schema->object([
                'article_id' => $schema->integer()->required(),
                'value' => $schema->string()->nullable()->required(),
                'option_ids' => $schema->array()->items($schema->integer())->required(),
                'reason' => $schema->string()->required(),
            ]))->required(),
        ];
    }

    /**
     * @param  list<array{id: int, title: string, text: string}>  $entries
     * @return array<mixed>
     */
    public function suggest(string $apiKey, Property $property, array $entries): array
    {
        $optionList = $property->options->map(fn ($option): array => ['id' => $option->id, 'label' => $option->label])->values()->all();
        $response = $this->prompt(
            json_encode(['property' => ['name' => $property->name, 'type' => $property->type, 'options' => $optionList], 'entries' => $entries], JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR),
            provider: [Ai::build([
                'driver' => 'openai',
                'key' => $apiKey,
                'store' => false,
                'models' => ['text' => ['default' => config('services.openai.smart_fill_model', 'gpt-6.1-terra')]],
            ])],
            timeout: 120,
        );
        $suggestions = $response->toArray()['suggestions'] ?? null;
        if (! is_array($suggestions)) {
            throw new RuntimeException('OpenAI hat keine auswertbaren Vorschläge geliefert.');
        }

        return $suggestions;
    }
}
