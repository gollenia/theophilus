<?php

test('the mail template escapes content and includes an optional action in html and text', function () {
    $data = ['title' => 'Hallo <Welt>', 'content' => "Text & Inhalt\nZweite Zeile", 'actionLabel' => 'Öffnen', 'actionUrl' => 'https://example.test/dokument?a=1&b=2'];
    $html = view('mail.template', $data)->render();
    $text = view('mail.template-text', $data)->render();

    expect($html)->toContain('Hallo &lt;Welt&gt;')
        ->toContain('Text &amp; Inhalt<br')
        ->toContain('https://example.test/dokument?a=1&amp;b=2')
        ->toContain('Öffnen')
        ->not->toContain('Hallo <Welt>');
    expect($text)->toContain('Hallo <Welt>')
        ->toContain('Text & Inhalt')
        ->toContain('Öffnen: https://example.test/dokument?a=1&b=2');
});

test('the mail template also renders without an action', function () {
    $data = ['title' => 'Hinweis', 'content' => 'Ein einfacher Text.'];
    expect(view('mail.template', $data)->render())->toContain('Ein einfacher Text.')->not->toContain('<a ');
    expect(view('mail.template-text', $data)->render())->toContain('Ein einfacher Text.');
});
