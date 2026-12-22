<?php

namespace App\Services;

use Symfony\Component\Mailer\Exception\TransportExceptionInterface;
use Throwable;

final class SmtpTestError
{
    // Only copy recognized diagnostic phrases. SMTP replies can echo credentials,
    // message headers, addresses, tokens and entire authentication exchanges.
    private const REASONS = [
        'authentication credentials invalid', 'authentication failed', 'authentication unsuccessful',
        'authentication required', 'invalid credentials', 'invalid login', 'invalid username or password',
        'username and password not accepted', 'bad credentials', 'application-specific password required',
        'account disabled', 'account locked', 'too many login attempts', 'authentication not allowed',
        'relaying disallowed', 'relay access denied', 'relay not permitted', 'unable to relay',
        'sender address rejected', 'recipient address rejected', 'sender not allowed', 'sender verify failed',
        'user unknown', 'mailbox unavailable', 'mailbox full', 'no such user', 'invalid recipient',
        'access denied', 'service unavailable', 'temporarily unavailable', 'too many connections',
        'rate limit exceeded', 'daily sending quota exceeded', 'message rejected', 'message blocked',
        'must issue a STARTTLS command first', 'STARTTLS required', 'TLS required',
        'certificate verify failed', 'connection refused', 'connection timed out', 'network is unreachable',
        'no route to host', 'name or service not known', 'temporary failure in name resolution',
        'timed out', 'closed unexpectedly', 'unable to connect with STARTTLS',
        'connection could not be established', 'failed to authenticate on SMTP server',
    ];

    public static function describe(?Throwable $exception): ?string
    {
        if (! $exception instanceof TransportExceptionInterface) {
            return null;
        }

        $message = $exception->getMessage();
        $code = $exception->getCode();
        $status = $code >= 400 && $code < 600 ? (string) $code : null;

        // Symfony may wrap multiple authenticator failures in one exception.
        if (preg_match('/(?:^|with message "|\n)([45]\d{2})(?:[ -]([45]\.\d{1,3}\.\d{1,3})\b)?[ -]([^"\r\n]*)/i', $message, $reply)) {
            $status = trim($reply[1].' '.$reply[2]);
            $message = $reply[3];
        }

        foreach (self::REASONS as $reason) {
            if (preg_match('/\b'.preg_quote($reason, '/').'\b/i', $message, $match)) {
                return trim($status.' '.$match[0]);
            }
        }

        return $status;
    }
}
