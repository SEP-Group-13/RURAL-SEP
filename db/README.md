# Database setup and CSV imports

Run the local database commands from the repository root in internal mode.
Use the database and user from your `.env` if you changed the defaults.

## Internal database

The local `.env` defines two credential pairs.

| Login | Username variable | Password variable | Used for |
| --- | --- | --- | --- |
| `rural_dev` | `POSTGRES_USER` | `POSTGRES_PASSWORD` | PostgreSQL bootstrap, schema changes, and fixture seeding |
| `rural_app` | `PGUSER` | `PGPASSWORD` | Express runtime |

On a new volume, PostgreSQL runs `schema.sql` and `app-role.sql` as the bootstrap
user. Express runs as the login set by `PGUSER` and receives read, insert and delete access to
the import tables plus use of the provenance ID sequence. Keep bootstrap
credentials out of the Express environment. When adding an import table, add its
required grants to `app-role.sql`.

Seed synthetic development data as the bootstrap user.

```sh
docker compose cp csv_data/. postgres:/data
docker compose exec postgres psql -X -U rural_dev -d rural_dev -f /sql/load.sql
```

`schema.sql` creates missing tables and indexes and preserves existing ones.
If your local development database was initialized before import provenance
was added, recreate it before running these commands.
`load.sql` imports the fixture files in dependency order in one transaction and
prints the resulting table totals. Both scripts can be rerun against a populated
database. If a fixture participant's identifier or UUID belongs to a different
participant, `load.sql` rolls back before importing dependent rows.

To look around: `docker compose exec postgres psql -U rural_dev -d rural_dev`, then `\dt` to list tables, `\d participant` to see one, `\q` to quit.

## Append another CSV

Copy the file into the container, then specify its path and the destination table.
For example, to append participants:

```sh
docker compose cp "new participants.csv" "postgres:/data/new participants.csv"
docker compose exec postgres psql -X -U rural_dev -d rural_dev --single-transaction -v target_table=participant -v "csv_file=/data/new participants.csv" -f /sql/import.sql
```

The import expects a header followed by data in the destination table's column
order, excluding the database-managed `import_file_id`. Import parent records
before files that reference them.

Rows that conflict with an existing primary or unique key are skipped and counted
in the output. The existing row keeps its values and original file association.
The importer stores the CSV's basename in `import_file.file_name` and assigns its
`import_file_id` to each new row. Each import that creates rows gets its
own ID, so files with the same name can be distinguished. Empty and duplicate-only
imports leave no file entry. Invalid field values or foreign keys on rows being
inserted roll back both the data and its file entry.

To find a participant record's source file:

```sql
SELECT p.participant_identifier, f.import_file_id, f.file_name
FROM participant AS p
JOIN import_file AS f USING (import_file_id);
```

## External deployment

Set `DATA_SOURCE_MODE=external` and the provisioned PostgreSQL connection
settings (`PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD`) in `.env`.
Run `docker compose up --build --wait` from a host that can reach the database.
See the [Docker guide](../DOCKER.md#start-the-backend) when switching modes.
