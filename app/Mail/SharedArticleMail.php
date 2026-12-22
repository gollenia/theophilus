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
        return new Envelope(subject: __('messages.share_subject'));
    }

    public function content(): Content
    {
        $content = __('messages.share_body', ['sender' => $this->senderName, 'title' => $this->articleTitle]);
        if ($this->token !== null && $this->passwordProtected) {
            $content .= "\n\n".__('messages.protected');
        }
        if ($this->pdfPath !== null) {
            $content .= "\n\n".__('messages.attached');
        }

        return new Content(
            view: 'mail.template',
            text: 'mail.template-text',
            with: [
                'title' => __('messages.share_title'),
                'content' => $content,
                'actionUrl' => $this->token !== null ? route('shared-pages.show', $this->token) : null,
                'actionLabel' => $this->token !== null ? __('messages.open') : null,
            ],
        );
    }

    /** @return list<Attachment> */
    public function attachments(): array
    {
        return $this->pdfPath !== null ? [Attachment::fromStorageDisk('local', $this->pdfPath)->as(__('messages.attachment'))->withMime('application/pdf')] : [];
    }
}
