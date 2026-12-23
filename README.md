<p align="center">
  <img src="apps/web/icons/app-icon.svg" alt="Weekilo icon" width="96" height="96">
</p>

<h1 align="center">Weekilo</h1>

<p align="center"><strong>Your body's story, week by week.</strong></p>

<p align="center">A personal, mobile-first PWA for logging daily body metrics from a bioimpedance scale and tracking weekly progress through simple averages and comparisons.</p>

Weekilo replaces a spreadsheet: log the morning's scale readings in a few taps on the phone, then see how this week compares with the last one without calculating anything. It is built for one person, on purpose, and is not a generic fitness platform.

| Home                                 | Entry                                  | History                                    | Trends                                   |
| ------------------------------------ | -------------------------------------- | ------------------------------------------ | ---------------------------------------- |
| ![Home screen](docs/images/home.png) | ![Entry screen](docs/images/entry.png) | ![History screen](docs/images/history.png) | ![Trends screen](docs/images/trends.png) |

## Features

- One measurement per date per account: weight is the only required field; body fat %, muscle %, resting metabolism, waist, sleep, disposition and notes are optional, and so are energy, alcohol and the off-protocol and sick flags, which start hidden. Picking a date with a record opens it for editing.
- BMI, body fat kg and muscle kg derived from each reading.
- The partial current week compared with the previous full week (Monday to Sunday), with neutral up/down/stable variations and percentage metrics in percentage points; no health advice or judgment.
- History grouped by week, one trend chart at a time, light and dark themes.
- CSV import from the old spreadsheet and CSV export for backup.
- Installable PWA with GitHub and Google sign-in and a private history per account, served by one Cloudflare Worker with D1.

In use. Try it at [weekilo.antonbsa.dev](https://weekilo.antonbsa.dev).

## Engineering Highlights

- One Cloudflare Worker serves the API and the web app, so there is one origin, no CORS and a first-party session cookie.
- Sign-in is OAuth only, with sessions in D1 and every query bound to one account, because sign-up is open and the data is personal.
- Merges deploy to a preview environment and only a published release reaches production, with a daily encrypted off-site backup.
- An AI agent can read an account's data through a read-only MCP server and collector routes behind personal tokens.

The [case study](docs/case-study.md) covers the problem, the constraints, the design and its trade-offs on one page.

## Quickstart

```sh
git clone https://github.com/antonbsa/weekilo.git
cd weekilo
nvm use
npm install
npm run db:setup
npm run dev
```

Open `http://localhost:5173` and tap **Sign in as dev** to sign in as the local seed user. The [run locally guide](docs/guides/run-locally.md) covers seeding, tests and the other scripts.

## Documentation

- [Case study](docs/case-study.md): the whole project on one page
- [Product](docs/product.md): what it is for, how it behaves, what it deliberately doesn't do and how it keeps running
- [Architecture](docs/architecture/overview.md): how it works end to end and why, with a page per subsystem
- [All documentation](docs/README.md): guides, operations, reference, decisions and history

## Contributing

Weekilo is maintained by [@antonbsa](https://github.com/antonbsa). Issues are welcome. Executable work is tracked as GitHub issues and described in [how the project is run](docs/architecture/project-process.md); conventions for coding agents live in [`AGENTS.md`](AGENTS.md).

## License

[MIT](LICENSE). The licenses of the icons copied from other sets are in [Third-party notices](THIRD_PARTY_NOTICES.md).
