<?php

namespace Database\Factories;

use App\Models\Article;
use App\Models\ArticlePublicShare;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Str;

/**
 * @extends Factory<ArticlePublicShare>
 */
class ArticlePublicShareFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $token = Str::random(48);

        return [
            'article_id' => Article::factory(),
            'token' => $token,
            'token_hash' => hash('sha256', $token),
            'password_hash' => null,
        ];
    }
}
