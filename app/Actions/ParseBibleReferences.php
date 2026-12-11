<?php

namespace App\Actions;

use Illuminate\Support\Str;

class ParseBibleReferences
{
    private const BOOKS = [
        'genesis' => 'genesis|gen|1 mose|1 mo', 'exodus' => 'exodus|ex|2 mose|2 mo',
        'levitikus' => 'levitikus|lev|3 mose|3 mo', 'numeri' => 'numeri|num|4 mose|4 mo',
        'deuteronomium' => 'deuteronomium|dtn|5 mose|5 mo', 'josua' => 'josua|jos',
        'richter' => 'richter|ri', 'rut' => 'ruth|rut', '1samuel' => '1 samuel|1 sam',
        '2samuel' => '2 samuel|2 sam', '1koenige' => '1 koenige|1 koen', '2koenige' => '2 koenige|2 koen',
        '1chronik' => '1 chronik|1 chr', '2chronik' => '2 chronik|2 chr', 'esra' => 'esra|esr',
        'nehemia' => 'nehemia|neh', 'esther' => 'esther|ester|est', 'hiob' => 'hiob|hi',
        'psalmen' => 'psalmen|psalm|ps', 'sprueche' => 'sprueche|spr', 'prediger' => 'prediger|pred|kohelet',
        'hohelied' => 'hohelied|hl', 'jesaja' => 'jesaja|jes', 'jeremia' => 'jeremia|jer',
        'klagelieder' => 'klagelieder|klgl', 'hesekiel' => 'hesekiel|hes|ezechiel|ez', 'daniel' => 'daniel|dan',
        'hosea' => 'hosea|hos', 'joel' => 'joel', 'amos' => 'amos|am', 'obadja' => 'obadja|obd',
        'jona' => 'jona|jon', 'micha' => 'micha|mi', 'nahum' => 'nahum|nah', 'habakkuk' => 'habakkuk|hab',
        'zephania' => 'zephania|zefanja|zef', 'haggai' => 'haggai|hag', 'sacharia' => 'sacharia|sachar ja|sacharja|sach',
        'maleachi' => 'maleachi|mal', 'matthaeus' => 'matthaeus|matthaus|matth|mt', 'markus' => 'markus|mk',
        'lukas' => 'lukas|lk', 'johannes' => 'johannes|joh|jn', 'apostelgeschichte' => 'apostelgeschichte|apg',
        'roemer' => 'roemer|romer|roem|rom', '1korinther' => '1 korinther|1 kor', '2korinther' => '2 korinther|2 kor',
        'galater' => 'galater|gal', 'epheser' => 'epheser|eph', 'philipper' => 'philipper|phil',
        'kolosser' => 'kolosser|kol', '1thessalonicher' => '1 thessalonicher|1 thess',
        '2thessalonicher' => '2 thessalonicher|2 thess', '1timotheus' => '1 timotheus|1 tim',
        '2timotheus' => '2 timotheus|2 tim', 'titus' => 'titus|tit', 'philemon' => 'philemon|phlm',
        'hebraeer' => 'hebraeer|hebraer|hebr', 'jakobus' => 'jakobus|jak', '1petrus' => '1 petrus|1 petr|1 pet',
        '2petrus' => '2 petrus|2 petr|2 pet', '1johannes' => '1 johannes|1 joh', '2johannes' => '2 johannes|2 joh',
        '3johannes' => '3 johannes|3 joh', 'judas' => 'judas|jud', 'offenbarung' => 'offenbarung|offb|off',
    ];

    /** @return list<array{book: string, chapter: int, start: int, end: int, label: string}> */
    public function inText(string $text): array
    {
        $normalized = Str::ascii(mb_strtolower($text), 'de');
        $aliases = [];
        foreach (self::BOOKS as $book => $names) {
            foreach (explode('|', $names) as $name) {
                $aliases[$name] = $book;
            }
        }
        uksort($aliases, fn (string $a, string $b): int => strlen($b) <=> strlen($a));
        $patterns = array_map(fn (string $alias): string => str_replace(' ', '\\.?\\s*', preg_quote($alias, '/')), array_keys($aliases));
        $regex = '/(?<![a-z0-9])('.implode('|', $patterns).')\.?\s+(\d{1,3})(?:\s*[,.:]\s*(\d{1,3})(?:\s*[-–—]\s*(\d{1,3}))?)?(?![a-z0-9])/iu';
        preg_match_all($regex, $normalized, $matches, PREG_SET_ORDER);
        $result = [];
        foreach ($matches as $match) {
            $alias = preg_replace('/\.?\s*/', '', $match[1]);
            $lookup = collect($aliases)->first(fn ($book, $name) => str_replace(' ', '', $name) === $alias);
            $chapter = (int) $match[2];
            $start = isset($match[3]) && $match[3] !== '' ? (int) $match[3] : 1;
            $end = isset($match[4]) && $match[4] !== '' ? (int) $match[4] : (isset($match[3]) && $match[3] !== '' ? $start : 200);
            if ($lookup && $chapter > 0 && $chapter <= 200 && $start > 0 && $end >= $start && $end <= 200) {
                $result[] = ['book' => $lookup, 'chapter' => $chapter, 'start' => $start, 'end' => $end, 'label' => $match[0]];
            }
        }

        return $result;
    }

    /** @return array{book: string, chapter: int, start: int, end: int, label: string}|null */
    public function query(string $text): ?array
    {
        $matches = $this->inText($text);
        if (count($matches) !== 1 || trim(Str::ascii(mb_strtolower($text), 'de')) !== trim($matches[0]['label'])) {
            return null;
        }

        return $matches[0];
    }

    /** @return list<string> */
    public function books(string $text): array
    {
        $normalized = preg_replace('/[.\s]+/u', '', Str::ascii(mb_strtolower(trim($text)), 'de'));
        if ($normalized === '' || $normalized === null) {
            return [];
        }

        $books = [];
        foreach (self::BOOKS as $book => $names) {
            foreach (explode('|', $names) as $name) {
                $alias = str_replace(' ', '', $name);
                if ($normalized === $alias || (! ctype_digit($normalized[0]) && $normalized === preg_replace('/^[1-3]/', '', $alias))) {
                    $books[] = $book;
                    break;
                }
            }
        }

        return $books;
    }
}
