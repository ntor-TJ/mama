# Migration 0001_init — notes

Creates the full Mama schema: enums, core/rider/auth/consent/entitlement/growth,
ride/earnings/events, region, and admin/governance tables (see `docs/data-dictionary.md`).

## Rollback

This is the initial migration. To roll back in a non-production environment, drop the
schema: `DROP SCHEMA public CASCADE; CREATE SCHEMA public;` then re-run migrations.
In production, roll forward with a corrective migration rather than dropping data.

## Post-migration

Run the analytics materialized views (not managed by Prisma migrations):

```
psql "$DATABASE_URL" -f prisma/sql/analytics_views.sql
```
