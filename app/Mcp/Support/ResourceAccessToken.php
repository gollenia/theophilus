<?php

namespace App\Mcp\Support;

use DateTimeImmutable;
use Laravel\Passport\Bridge\AccessToken;
use League\OAuth2\Server\Entities\ScopeEntityInterface;
use League\OAuth2\Server\Entities\Traits\AccessTokenTrait;
use LogicException;

class ResourceAccessToken extends AccessToken
{
    use AccessTokenTrait {
        toString as private defaultTokenToString;
    }

    public function toString(): string
    {
        $scopes = array_map(fn (ScopeEntityInterface $scope): string => $scope->getIdentifier(), $this->getScopes());
        if (! in_array('mcp:use', $scopes, true)) {
            return $this->defaultTokenToString();
        }

        $this->initJwtConfiguration();
        $issuer = rtrim((string) config('app.url'), '/');
        if ($issuer === '') {
            throw new LogicException('APP_URL must be configured for MCP OAuth tokens.');
        }

        return $this->jwtConfiguration->builder()
            ->permittedFor($this->getClient()->getIdentifier(), $issuer.'/mcp')
            ->issuedBy($issuer)
            ->identifiedBy($this->getIdentifier())
            ->issuedAt(new DateTimeImmutable)
            ->canOnlyBeUsedAfter(new DateTimeImmutable)
            ->expiresAt($this->getExpiryDateTime())
            ->relatedTo($this->getUserIdentifier() ?? $this->getClient()->getIdentifier())
            ->withClaim('scopes', $this->getScopes())
            ->getToken($this->jwtConfiguration->signer(), $this->jwtConfiguration->signingKey())
            ->toString();
    }
}
