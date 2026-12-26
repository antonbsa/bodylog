# Local DB Tooling

Development-only tooling for preparing and seeding the local Cloudflare D1 database.

These commands never target remote or production D1. They only use Wrangler's local D1 mode.

## Commands

Prepare local D1 for development:

```sh
npm run db:setup
```

This applies local migrations and seeds mock measurements only when the local `measurements` table is empty.

Seed or update the default mock measurements:

```sh
npm run db:seed
```

Reset local measurements and seed them again:

```sh
npm run db:reset
```

For deterministic data, pass an explicit date:

```sh
npm run db:seed -- --today 2026-06-11
```

For a shorter or longer history, `--weeks N` seeds N full weeks before the current one. The default is 13, which always covers at least 90 days; `--weeks 26` covers about six months:

```sh
npm run db:seed -- --weeks 26
```

## Seed Data

The seed attaches every measurement to the dev user that `POST /api/auth/dev-login` (**Entrar como dev**) signs in as, found by its `dev`/`dev` identity and created when missing. It creates:

- the previous full Monday-to-Sunday weeks (13 by default, `--weeks N` to change it, drifting further from the current values the older they are);
- the current partial week through the selected `today` date;
- one current-week record with missing optional values.

The seeded records carry every numeric field (weight, body fat, muscle, resting metabolism, waist, sleep and disposition); the missing-values record lacks body fat, metabolism, waist, sleep and disposition.

It also turns on everything optional for the dev user: all the measurement fields, and Water with the suggested target, the default stop time and one container. Each applies only where the account never chose, so reseeding keeps what you changed in Settings. The records don't fill energy, alcohol, joint pain, the flags or notes, and no water logs are seeded. Reminders stay off, because they are turned on per device.

Dates are generated in TypeScript because weekly grouping and current-week comparison depend on the current date. The SQL shape stays readable in `seed-template.sql`.
