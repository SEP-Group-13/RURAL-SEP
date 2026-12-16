# Developing with Docker

Start Docker and run these commands from the repo root. On your first run, copy
`.env.example` to `.env`. Keep your existing `.env` if you already have one.

```sh
cp .env.example .env
```

## Start the backend

```sh
docker compose up --build --wait
docker compose ps
```

With `DATA_SOURCE_MODE=internal`, both services should show `healthy`.
`DATA_SOURCE_MODE=external` runs just `data-service` with the provisioned
database connection from `.env`. Express listens on
[localhost:3000](http://localhost:3000) by default. If startup fails, run
`docker compose ps -a` to see stopped containers too, then check the logs for
the service that failed.

To switch modes, run `docker compose down` with the current settings, update
`DATA_SOURCE_MODE` and the `PG*` settings in `.env`, then run
`docker compose up --wait`.

## While you work

| What changed? | What to do |
| --- | --- |
| Backend source | Save the file. The server reloads automatically. |
| Dependencies or the `Dockerfile` | Run `docker compose up --build --wait`. |
| A setting in `.env` | Run `docker compose up --wait` to apply it. |

If port 3000 is taken, set `DATA_SERVICE_PORT=3001` in `.env` and run
`docker compose up --wait`. Use port 3001 for requests from your machine.

For UI work, run `npm ci` with Node.js 24, then `npm run dev:client` in a separate
terminal and open the URL it prints. The frontend uses mock API responses by
default. To send its API requests to Express, start it with
`VITE_MOCK_API=false npm run dev:client`. If you changed the backend port, set
`API_URL=http://localhost:3001` on that same command.

## See what the server is doing

```sh
docker compose logs -f data-service
```

This shows `console.log` and errors from the backend. Press Ctrl+C to stop
following the logs. The backend keeps running.

To see PostgreSQL's own logs, run `docker compose logs postgres`.

To check that Express answers HTTP requests from your machine, run
`curl -i http://localhost:3000/api/does-not-exist`. A JSON `404` is expected for
this URL. To try an implemented endpoint, use its actual path and HTTP method.

## Run SQL directly

```sh
docker compose exec postgres sh -c 'exec psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
```

At the `psql` prompt, run `SELECT 1;` for a quick query, `\dt` to list tables or
`\q` to quit. If you need tables and fixture data, follow the
[database setup guide](db/README.md).

## Run a backend check inside Docker

```sh
docker compose exec data-service npm run build:server
docker compose exec data-service npx tsc --project server/tsconfig.json --noEmit
```

`docker compose exec` runs a command inside an already running service. These
commands use the container's Node version and installed dependencies.

## Stop for the day

```sh
docker compose down
```

This keeps your database data for next time. Use `docker compose down --volumes`
only when you want to delete the local database.
