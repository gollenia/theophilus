# Theophilus

Theophilus is a self-hosted knowledge management app. Organize documents in workspaces, turn related pages into structured collections, and use the same data in calendars, charts, and dashboards. The interface is available in English and German. You can choose regional formats for dates, times, and numbers independently of the interface language.

## Features

- **Documents** — Write in a block editor, organize pages in a hierarchy, link related documents, and reuse templates. Insert Bible passages by translation and verse range, record audio, or export a document as a PDF.
- **Planning** — Capture ideas and track tasks and subtasks in list, Kanban, or Gantt views. Show Google calendars, page reminders, task due dates, and collection events together. Reschedule reminders from the inbox.
- **Search and navigation** — Find pages by text or tag, revisit recently opened documents, and switch between tools with the command palette. An optional semantic search service can find related content by meaning.
- **Dashboards** — Build separate dashboards for workspaces and collections using the same widget catalog. You can also embed a chart directly in a document.
- **Access** — Manage workspace membership and permissions, sign in with passkeys or two-factor authentication, and grant external clients access through the [Model Context Protocol](#mcp).

### Collections

Each entry is a document with typed properties. Filter and sort entries, then choose a table, list, cards, board, calendar, timeline, Gantt chart, or map to explore the data.

- **Table** — Headers stay visible as you scroll. Rename the title column per collection, unpin it, or show just the icon for a property. Text cells suggest values already used in the column. Arrow keys save the current edit and move between cells.
- **List** — Entries start collapsed. On desktop, selected properties line up in columns. On a phone, expand a row to see its properties or open the document directly.
- **Dashboard** — Use the plus button beside the view tabs to add a shared dashboard. Widgets default to the current collection and can draw data from another collection in the same workspace. Each widget uses its own filters, independently of the table search and filters.
- **Formulas** — The editor suggests fields and functions by name. Preview results as you type, including counts, sums, averages, minima, and maxima across repeated rows.
- **Live updates** — The table defers background updates while you edit. If the server rejects a save because the cell has changed, a notice identifies the affected property.

For example, create a collection with one document per exercise. Add a **Repeater** property called *Sets* with a date, weight, and repetition count for each row. Calculate training volume by multiplying weight by repetitions, then sum the rows for the exercise. To see progress over time, plot the individual weights against their dates in a line chart in the repeater, a document, or a dashboard.

See the [changelog](CHANGELOG.md) for changes by version.

## Local development

Use PHP 8.5, Composer, Node.js, and pnpm. The default [local configuration](.env.example) uses SQLite, so enable the PHP SQLite driver. CI and the container build use Node.js 24 and pnpm 11.9.0.

From the project root on a fresh checkout, run

```bash
cp .env.example .env
composer install
php artisan key:generate
touch database/database.sqlite
php artisan migrate
php artisan storage:link
php artisan passport:ensure-keys
pnpm install --frozen-lockfile
pnpm run build
```

Set `SETUP_TOKEN` in `.env` to a random value of at least 32 characters. You can generate one with `openssl rand -hex 32`. Start the development server with

```bash
composer run dev
```

Open [the setup page](http://localhost:8000/setup) and enter the token to create the first administrator account. Add other users through user management.

### Optional integrations

| Feature | Configuration |
| --- | --- |
| Bible passages | Point `BIBLE_API_URL` at a running Bible API. |
| Semantic search | Set `SEMANTIC_SEARCH_URL` and use the same `SEMANTIC_SEARCH_TOKEN` in the app and search service. |
| Live updates | Set `BROADCAST_CONNECTION=reverb`, configure the Reverb credentials and host settings in `.env`, and run `php artisan reverb:start` in a separate terminal. |
| Google Calendar | Configure `GOOGLE_CALENDAR_CLIENT_ID` and `GOOGLE_CALENDAR_CLIENT_SECRET`. |
| Audio transcription | Add a personal API key in **Settings → OpenAI**. A worker must process the `transcription` queue. |

## Docker Compose

[compose.yaml](compose.yaml) runs the app, landing page, PostgreSQL 17, Laravel Reverb, scheduler, and separate workers for default jobs, PDFs, and transcription. It also includes the Bible API and semantic search service.

### Configure the deployment

Set the following variables in your Compose environment. Use a separate deployment configuration from the local development setup.

| Variable | Value |
| --- | --- |
| `APP_URL` | Full public URL of the app, for example `https://app.example.org`. |
| `APP_KEY` | Generate once with `printf 'base64:%s\n' "$(openssl rand -base64 32)"`. Keep the same key across deployments. |
| `POSTGRES_PASSWORD` | A persistent password for the PostgreSQL database. |
| `SETUP_TOKEN` | A random secret of at least 32 characters for initial setup. |
| `SEMANTIC_SEARCH_TOKEN` | A private token shared by the app and the search service. |
| `REVERB_APP_ID`, `REVERB_APP_KEY`, `REVERB_APP_SECRET` | An application identifier, a public client key, and a separate private secret for Reverb. |
| `REVERB_PUBLIC_HOST` | Public WebSocket hostname, for example `ws.example.org`. The defaults use HTTPS on port 443. |

The stack pulls published images by default. Override `APP_IMAGE`, `LANDING_IMAGE`, `SEARCH_IMAGE`, or `BIBLE_IMAGE` to select specific images.

After the `migrate` service succeeds, the `web` container runs `php artisan optimize` at startup using its runtime environment. This caches configuration, events, routes and views. Only the `migrate` service runs database migrations, controlled by `MIGRATE_ON_START`.

The `web` service uses a dynamic PHP-FPM pool. It starts with 3 workers, keeps 3–6 idle, allows up to 20 concurrent requests and recycles each worker after 500 requests. To tune the pool, override the `PHP_FPM_PM_*` variables listed under `web` in [compose.yaml](compose.yaml) and recreate the web container. No image rebuild is required.

```bash
docker compose config --quiet
docker compose pull
docker compose up -d
```

The `migrate` service ensures Passport signing keys exist and runs database migrations by default. Set `MIGRATE_ON_START=false` if you manage migrations separately.

### Route traffic and finish setup

Compose exposes internal ports only. Connect a reverse proxy or Dokploy domain to each public service.

| Example hostname | Internal destination | Purpose |
| --- | --- | --- |
| `app.example.org` | `web:8080` | Application and setup page |
| `example.org` | `landing:8080` | Landing page with a link to `APP_URL` |
| `ws.example.org` | `reverb:8080` | Live updates, with WebSocket support enabled |

Open `/setup` on the app domain and use `SETUP_TOKEN` to create the first administrator account. For local HTTP-only testing, set `SESSION_SECURE_COOKIE=false`.

**Backups** — Back up the `postgres-data`, `app-private`, and `app-public` volumes together. The private volume holds the Passport signing keys. The `semantic-models` volume stores the search models.

## MCP

Connect an MCP client to `/mcp` on your app domain and authorize it with OAuth through Laravel Passport. In MCP settings, choose which workspaces the client can read or write and which actions it can perform. The signed-in user's workspace permissions still apply.

Personal tasks and ideas have independent read and create permissions under **Settings → MCP**. Each permission is off by default and applies to all MCP connections for that account. Search with `list_tasks` or `list_ideas` using `query`, then open a result with `read_task` or `read_idea`. Use `create_task` with a list of subtask titles to create a project. With `create_idea`, the first line of `text` becomes the title. These tools save directly. Document changes still require inbox approval.

## Development commands

```bash
pnpm run dev                 # Vite development server
pnpm run build               # Production frontend build
pnpm run types:check         # TypeScript
pnpm run check               # Biome
pnpm run i18n:check          # Translation checks and tests
pnpm run i18n:lint           # Check for untranslated UI text
vendor/bin/pest              # PHP tests
node --experimental-strip-types --test tests/Unit/*/*.test.ts tests/Unit/*/*.test.mjs
composer ci:check            # Combined frontend and PHP checks
```

The [landing page](resources/js/components/landing) ships as a separate image, `ghcr.io/gollenia/theophilus-landing`. Use `pnpm run dev:landing` for local development and `pnpm run build:landing` for a production build. Rebuild and redeploy the landing image to publish changes.

## License

Theophilus is licensed under the MIT license as declared in [composer.json](composer.json). See the chart kit's [NOTICE](resources/js/components/ui/charts/NOTICE) for third-party licenses and attribution.
