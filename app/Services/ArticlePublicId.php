<?php

namespace App\Services;

class ArticlePublicId
{
    public static function encode(string $uuid): string
    {
        $bytes = hex2bin(str_replace('-', '', $uuid));

        if ($bytes === false || strlen($bytes) !== 16) {
            throw new \InvalidArgumentException('Invalid UUID.');
        }

        return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
    }

    public static function decode(string $id): ?string
    {
        if (! preg_match('/\A[A-Za-z0-9_-]{22}\z/', $id)) {
            return null;
        }

        $bytes = base64_decode(strtr($id, '-_', '+/').'==', true);
        if ($bytes === false || strlen($bytes) !== 16 || rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=') !== $id) {
            return null;
        }

        $hex = bin2hex($bytes);

        return substr($hex, 0, 8).'-'.substr($hex, 8, 4).'-'.substr($hex, 12, 4).'-'.substr($hex, 16, 4).'-'.substr($hex, 20, 12);
    }
}
