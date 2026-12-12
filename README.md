# Theophilus

Theophilus ist eine selbst gehostete Anwendung für persönliches Wissensmanagement. Sie organisiert Dokumente in Workspaces und verbindet sie mit strukturierten Collections, einer Bibelansicht und einer MCP-Schnittstelle.

## Funktionen

- Dokumente in einer hierarchischen Seitenstruktur erstellen, bearbeiten und verlinken; Inhalte mit dem Blockeditor und Vorlagen gestalten.
- Collections mit typisierten Properties und Ansichten wie Tabelle, Board, Timeline, Kalender und geografischer Karte verwalten.
- Workspace-Dashboards mit Widgets und Diagrammen gestalten; zuletzt verwendete Seiten werden pro Mitglied erfasst.
- Dokumente suchen und über MCP für berechtigte Clients zugänglich machen und bearbeiten.
- Benutzer und Workspace-Berechtigungen verwalten; Anmeldung unter anderem mit Zwei-Faktor-Authentifizierung und Passkeys.

Die Änderungen der veröffentlichten Versionen sind im [Changelog](CHANGELOG.md) dokumentiert.

## Voraussetzungen

Für die lokale Entwicklung werden PHP 8.5, Composer, Node.js und pnpm benötigt. Die CI verwendet Node.js 22; das Container-Build verwendet Node.js 24 und pnpm 11.9.0. Für die Standardeinstellung in `.env.example` wird SQLite benötigt.

## Lokal starten

```bash
composer install
cp .env.example .env
php artisan key:generate
touch database/database.sqlite
php artisan migrate
php artisan storage:link
php artisan passport:ensure-keys
pnpm install --frozen-lockfile
pnpm run build
```

In `.env` einen zufälligen `SETUP_TOKEN` mit mindestens 32 Zeichen setzen. Anschließend den Entwicklungsserver starten:

```bash
composer run dev
```

Beim ersten Start `/setup` aufrufen und mit dem Einrichtungsschlüssel das erste Administratorkonto anlegen. Weitere Benutzer werden über die Benutzerverwaltung angelegt. Für Bibel- und semantische Suchfunktionen müssen die entsprechenden Dienste erreichbar und ihre URLs in der Umgebung konfiguriert sein; für die semantische Suche wird außerdem ein gemeinsamer `SEMANTIC_SEARCH_TOKEN` benötigt.

## Docker Compose

Die Datei [compose.yaml](compose.yaml) beschreibt den Produktions-Stack mit Anwendung, eigener Landingpage, Queue, Scheduler, MariaDB, Bibel-API und semantischer Suche. Sie verwendet standardmäßig veröffentlichte Images; bei Bedarf lassen sich die Image-Adressen über `APP_IMAGE`, `LANDING_IMAGE`, `SEARCH_IMAGE` und `BIBLE_IMAGE` überschreiben.

Vor dem Start mindestens `APP_KEY`, `APP_URL`, `DB_PASSWORD`, `DB_ROOT_PASSWORD`, `SEMANTIC_SEARCH_TOKEN`, `GOTENBERG_API_PASSWORD` und für die Ersteinrichtung `SETUP_TOKEN` in der Compose-Umgebung setzen. Für `GOTENBERG_API_PASSWORD` ein zufälliges Geheimnis verwenden. Den Anwendungsschlüssel einmalig als `base64:` gefolgt von `openssl rand -base64 32` erzeugen und dauerhaft beibehalten.

```bash
docker compose pull
docker compose up -d
```

Die Landingpage wird als eigenständiges Image `ghcr.io/gollenia/theophilus-landing` veröffentlicht. Ihre Inhalte liegen in `resources/js/components/landing`; lokal lässt sie sich mit `pnpm run dev:landing` bearbeiten und mit `pnpm run build:landing` bauen. Nach Änderungen muss das Image neu gebaut und in Dokploy aktualisiert werden. Der Link zur App verwendet die Compose-Variable `APP_URL`.

Der Dienst `web` stellt intern Port 8080 bereit. Der Dienst `landing` stellt ebenfalls Port 8080 bereit. In Dokploy wird `app.theophilus.at` mit `web` und `theophilus.at` mit `landing` verbunden; `APP_URL` muss die vollständige App-Adresse `https://app.theophilus.at` enthalten. Für den Zugriff muss ein Reverse-Proxy beziehungsweise in Dokploy die öffentliche Domain mit diesem Dienst verbunden werden; die Compose-Datei veröffentlicht selbst keinen Host-Port. Für rein lokales HTTP ist `SESSION_SECURE_COOKIE=false` vorgesehen.

Die Volumes `database`, `app-private` und `app-public` zusammen sichern. Im privaten Volume liegen auch die dauerhaft benötigten Passport-Schlüssel. Das Volume `semantic-models` enthält die Modelle des Suchdienstes.

## MCP

Die MCP-Schnittstelle liegt unter `/mcp` und verwendet OAuth über Laravel Passport. Der Zugriff auf Workspaces und die erlaubten MCP-Aktionen werden in den MCP-Einstellungen verwaltet. Der Dienst berücksichtigt die Berechtigungen des angemeldeten Benutzers und des jeweiligen Workspaces.

## Entwicklung und Prüfungen

```bash
pnpm run dev                 # Vite-Entwicklungsserver
pnpm run build               # Produktions-Build
pnpm run types:check         # TypeScript
pnpm run check               # Biome
vendor/bin/pest              # PHP-Tests
node --test tests/Unit/*.test.ts  # TypeScript-Unit-Tests
```

`composer ci:check` führt die im Projekt definierten CI-Prüfungen aus. Der vollständige Biome-Lauf kann derzeit bei den importierten Chart-Kit-Dateien Fehler und Warnungen melden.

## Lizenz

Die Lizenzangabe des Projekts steht in [composer.json](composer.json). Hinweise und Lizenztexte des importierten Chart-Kits stehen in dessen [NOTICE](resources/js/components/ui/charts/NOTICE).
