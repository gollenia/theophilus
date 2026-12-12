<?php

namespace App\Mail;

use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Attachment;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class SharedArticleMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(
        public string $articleTitle,
        public string $senderName,
        public ?string $token,
        public bool $passwordProtected,
        public ?string $pdfPath,
    ) {}

    public function envelope(): Envelope
    {
        return new Envelope(subject: 'Theophilus – Dokument geteilt');
    }

    public function content(): Content
    {
        $content = $this->senderName.' hat das Dokument „'.$this->articleTitle.'“ mit dir geteilt.';
        if ($this->token !== null && $this->passwordProtected) {
            $content .= "\n\nDas Dokument ist passwortgeschützt. Bitte erfrage das Passwort separat.";
        }
        if ($this->pdfPath !== null) {
            $content .= "\n\nDas Dokument findest du als PDF im Anhang.";
        }

        return new Content(
            view: 'mail.template',
            text: 'mail.template-text',
            with: [
                'title' => 'Ein Dokument für dich',
                'content' => $content,
                'actionUrl' => $this->token !== null ? route('shared-pages.show', $this->token) : null,
                'actionLabel' => $this->token !== null ? 'Dokument öffnen' : null,
            ],
        );
    }

    /** @return list<Attachment> */
    public function attachments(): array
    {
        return $this->pdfPath !== null ? [Attachment::fromStorageDisk('local', $this->pdfPath)->as('Dokument.pdf')->withMime('application/pdf')] : [];
    }
}
