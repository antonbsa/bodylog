# Measurements

What a measurement is and the rules the app computes from it: fields, validation limits, derived values, weekly averages and comparison, and the CSV format. How it is stored (the table, its keys and its owner) is in [Database](database.md).

## Entity

A measurement represents the body metrics one user recorded for one date.

There is at most one measurement per date per user (`UNIQUE (user_id, date)`).

## Fields

| Field                   | Type        | Required | Description                                                                                                                                                                                                                                                                                      |
| ----------------------- | ----------- | -------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`                    | string      |      yes | Unique measurement identifier.                                                                                                                                                                                                                                                                   |
| `userId`                | string      |      yes | Owning user; stored as `user_id`, not sent over the API.                                                                                                                                                                                                                                         |
| `date`                  | string      |      yes | Measurement date in `YYYY-MM-DD` format, unique per user.                                                                                                                                                                                                                                        |
| `weightKg`              | number      |      yes | Body weight in kilograms.                                                                                                                                                                                                                                                                        |
| `bodyFatPercentage`     | number/null |       no | Body fat percentage from the scale.                                                                                                                                                                                                                                                              |
| `musclePercentage`      | number/null |       no | Muscle percentage from the scale.                                                                                                                                                                                                                                                                |
| `restingMetabolismKcal` | number/null |       no | Resting metabolism from the scale.                                                                                                                                                                                                                                                               |
| `waistCm`               | number/null |       no | Waist in centimeters, one decimal (30–250).                                                                                                                                                                                                                                                      |
| `sleepHours`            | number/null |       no | Hours slept the previous night, one decimal (0–24).                                                                                                                                                                                                                                              |
| `disposition`           | number/null |       no | Integer from 1 (indisposto) to 5 (disposto): how the user feels at waking.                                                                                                                                                                                                                       |
| `energy`                | number/null |       no | Integer from 1 (sem energia) to 5 (com energia): energy and focus over the previous day, apart from disposition, which is how the user feels at waking.                                                                                                                                          |
| `alcohol`               | number/null |       no | Integer band of the previous day's alcohol: 0 none, 1 little (1–2 doses), 2 moderate (3–4), 3 a lot (5+). One dose is a can of beer, a glass of wine or a shot of spirits.                                                                                                                       |
| `offProtocol`           | true/null   |       no | `true` when the weigh-in broke the protocol (morning, fasting, after the bathroom, before water or training, usual scale); never `false`.                                                                                                                                                        |
| `sick`                  | true/null   |       no | `true` when the user was ill or had symptoms; never `false`.                                                                                                                                                                                                                                     |
| `jointPain`             | map         |       no | Pain level of the last 24 hours per joint: an integer from 1 (leve) to 5 (forte) keyed by joint (`kneeRight`, `shoulderLeft`, …, 14 joints in [ADR 0058](../decisions/0058-joint-pain-per-joint.md)). Sparse: only recorded joints appear, `{}` when none; a joint without pain is not recorded. |
| `notes`                 | string/null |       no | Free text, trimmed; blank notes are stored as `null`. In the CSV export a note starting with `=`, `+`, `-` or `@` gets a leading `'` so spreadsheets don't run it; the import strips it.                                                                                                         |
| `createdAt`             | string      |      yes | Creation timestamp.                                                                                                                                                                                                                                                                              |
| `updatedAt`             | string      |      yes | Last update timestamp.                                                                                                                                                                                                                                                                           |

Hard validation limits that block saving: weight 20–300 kg, body fat and muscle 1–80%, resting metabolism 500–5000 kcal, waist 30–250 cm, sleep 0–24 h, disposition integer 1–5 (`0032-add-waist-sleep-disposition-and-notes-fields.md`), energy integer 1–5, joint pain integer 1–5 per joint (`0058-joint-pain-per-joint.md`), alcohol integer 0–3 (`0053-body-state-measurement-fields.md`). The limits live in `domain/measurement.ts`.

## Units

Storage, the API, CSV and MCP use kg and cm. Each account picks how the app shows and collects them ([ADR 0057](../decisions/0057-per-account-weight-and-length-units.md)): `weightUnit` (`kg` or `lb`) for weight, fat mass and muscle mass, and `lengthUnit` (`cm` or `in`) for waist and height. Conversions live in `domain/units.ts`:

- Input in lb or in is stored as kg or cm rounded to 2 decimals; height typed as feet and inches is stored as whole cm.
- lb and in are shown with 1 decimal and height as feet and whole inches. A value typed and saved reads back unchanged.
- The hard limits above are shown converted, narrowed inward to 1 decimal (weight 44.1–661.3 lb, waist 11.9–98.4 in, height 1 ft 8 in to 8 ft 2 in), so any value inside them stores within the kg and cm limits.
- BMI is always computed from kg and m.

The new fields carry no "previous day" prefix in their names, like `sleepHours`; the "ontem" meaning is in the Entry captions. Flags are `true` or `null`: the API accepts `false` and stores it as `null`, the database holds 1 or `NULL`, and a flag can't be turned off through a CSV import (an empty cell keeps the stored value). The four fields are off by default for every account, so they show only after the user turns them on in Settings (`0052-hideable-optional-measurement-fields.md`).

## Derived Values

Derived values should be calculated by the application and are not stored.

### BMI

```txt
BMI = weightKg / (heightM * heightM)
```

`heightM` is the user's height (`users.height_cm`, set in Settings) converted from centimeters to meters. Height belongs to the user, not the measurement record; while it is unset, BMI is `null` and shows "—".

### Body Fat Mass

```txt
bodyFatKg = weightKg * bodyFatPercentage / 100
```

Only available when `bodyFatPercentage` is present.

### Muscle Mass

```txt
muscleKg = weightKg * musclePercentage / 100
```

Only available when `musclePercentage` is present.

## Weekly Grouping

Weeks start on Monday and end on Sunday.

Each measurement belongs to exactly one week based on its `date`.

## Weekly Average Rules

- Only existing measurements are included.
- Missing days are ignored.
- Missing optional values are ignored for that specific metric.
- A metric average should be `null` when no values are available for that metric.
- Waist, sleep, disposition, energy and alcohol are averaged like the other optional metrics.
- Each joint's pain is averaged on its own over the days that have a level for it, so a week holds an average only for the joints recorded in it (ADR 0058).
- `offProtocol` and `sick` are never averaged. A measurement flagged off-protocol still enters every average, trend and comparison: the flag is information, and consumers decide what to discard (`0053-body-state-measurement-fields.md`).
- Each week also lists the `recordedDates` (ascending) that have a measurement; `measurementCount` is their count. The weekly registration target is 7 (`0035-use-seven-day-weekly-target.md`).

Example:

```txt
If a week has 4 weight values and 2 body fat values:
- weight average uses 4 values;
- body fat average uses 2 values.
```

## Event Metrics

Trends and the weekly card on Home count `offProtocol`, `sick`, `jointPain` and `alcohol` in days instead of averaging them (`0073-count-event-metrics-in-days.md`). `domain/event-metrics.ts` says what an occurrence is.

- An occurrence is a date with the flag set, a joint with a level, or alcohol from 1 to 3. Alcohol 0 is a recorded day without an occurrence.
- Over all joints a date counts once, at its highest level; a single joint uses its own level.
- In Trends, days are counted per Monday-to-Sunday week in a window of up to 182 days, and per calendar month in a longer one. The window starts at the beginning of its first week or month.
- On Home, the current and the previous week each count their days, per joint for joint pain. The two counts are shown side by side and never compared as a variation. Changes that haven't synced are left out there, while Trends includes them.

## Weekly Comparison Rules

The comparison is:

```txt
partial current week vs previous full week
```

The API returns weekly averages only; the UI computes the variation between the two weeks (`0039-compute-weekly-variation-in-the-ui.md`). Missing metrics in either week produce no comparison, never a zero.

For percentage-based metrics such as body fat percentage and muscle percentage, absolute variation must be displayed as percentage points.

Example:

```txt
16.20% → 14.46% = -1.74 percentage points
```

## CSV Format

Canonical CSV headers:

```txt
date,weight_kg,body_fat_percentage,muscle_percentage,resting_metabolism_kcal,waist_cm,sleep_hours,disposition,energy,alcohol,off_protocol,sick,joint_pain_neck,joint_pain_shoulder_left,joint_pain_shoulder_right,joint_pain_elbow_left,joint_pain_elbow_right,joint_pain_wrist_left,joint_pain_wrist_right,joint_pain_lower_back,joint_pain_hip_left,joint_pain_hip_right,joint_pain_knee_left,joint_pain_knee_right,joint_pain_ankle_left,joint_pain_ankle_right,notes,created_at,updated_at
```

In the export a set flag is `1` and an unset one is an empty cell. The 14 `joint_pain_<joint>` columns (`joint_pain_knee_right`, joint keys in snake_case, head to toe) hold the 1–5 level of each joint and are empty for a joint not recorded that day; an empty cell on import keeps the stored level, so a CSV can set a joint's pain but never clear it ([ADR 0058](../decisions/0058-joint-pain-per-joint.md)).

CSV export uses this full canonical format and omits the internal `id` field. CSV import identifies columns by header name (the canonical names and the spreadsheet aliases), requires only `date` and `weight_kg`, and upserts the signed-in user's records by `date`; the format and the overwrite rules are in the [API contract](api-contract.md#csv-import). The agent-facing version, rendered from the importer's aliases and limits, is the public page `/import-format.md` ([API contract](api-contract.md#import-format)).

Imported values are validated against the same limits as the form; dates must be real calendar dates, such as `2026-02-28` or `28/02/2026`, never `2026-02-30`.

## Changing This

A new measurement field or a changed limit updates, in the same change: the Fields table and the limits here, the schema and a migration ([Database](database.md#changing-the-schema)), the contracts and the [API contract](api-contract.md), the CSV headers and the importer's aliases (which `/import-format.md` renders), the export, and the weekly average and comparison rules when the field is averaged or compared. A changed rule also updates the product's behavior rules and the `CHANGELOG.md` entry.
