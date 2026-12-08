---
status: Accepted
area: product
amends: ["0053"]
---

# 0058 — Joint Pain per Tracked Joint

## Status

Accepted

## Context

ADR 0053 left joint pain out of the body-state fields because one 0–5 score mixes joints and hides the per-joint trend the persistent-pain deload signal reads. The owner's plan reads pain per joint, so this decision records it per joint, across recording, storage, the API, Registro and the later CSV, averages and Tendências work.

## Decision

- **Granularity: joint plus side.** A joint with two sides is two entries; no plan rule reads sub-areas, so there is no finer split.
- **Fixed catalog of 14 joints in `domain/`**, shared by both apps, ordered head to toe with left before right (the order body-tracking pickers list regions in). Keys are camelCase and double as the stored values:

  | Key                             | Label (pt-BR)                         |
  | ------------------------------- | ------------------------------------- |
  | `neck`                          | Pescoço                               |
  | `shoulderLeft`, `shoulderRight` | Ombro esquerdo, Ombro direito         |
  | `elbowLeft`, `elbowRight`       | Cotovelo esquerdo, Cotovelo direito   |
  | `wristLeft`, `wristRight`       | Punho esquerdo, Punho direito         |
  | `lowerBack`                     | Lombar                                |
  | `hipLeft`, `hipRight`           | Quadril esquerdo, Quadril direito     |
  | `kneeLeft`, `kneeRight`         | Joelho esquerdo, Joelho direito       |
  | `ankleLeft`, `ankleRight`       | Tornozelo esquerdo, Tornozelo direito |

- **Storage in a child table.** `measurement_joint_pain` has `measurement_id` (FK to `measurements(id)`, `ON DELETE CASCADE`), `joint` (TEXT, a catalog key) and `level` (INTEGER, CHECK 0–5), with primary key `(measurement_id, joint)`. A joint without a row is not recorded, so "not recorded" never becomes 0. The table has no `user_id`: user scope goes through the measurement, so every read and write filters on measurements owned by the repository's user (ADR 0044).
- **The tracked joints are a preference, not optional fields.** `users.tracked_joints` holds a JSON array of catalog keys, NULL meaning none tracked, so no account tracks a joint until it opts in. It is exposed as `SessionUser.trackedJoints` and updated by `PATCH /api/me` (`trackedJoints` replaces the whole list, is normalized to catalog order and rejects unknown keys), as ADR 0052 does for `measurementFields`. Rejected: adding joint keys to the optional-field union, which would change the "N de 11" count in Ajustes and leak into code typed on that union (Início, Histórico).
- **Wire shape: a `jointPain` map**, `{ "kneeRight": 2 }`. Reads return a sparse map holding only the recorded joints (`{}` when none). Input accepts catalog key → integer 0–5 or `null`; `null` or an omitted key means not recorded, an unknown key or an out-of-range value is `INVALID_MEASUREMENT_INPUT`, and omitting `jointPain` is the same as `{}`. A map matches the flat style of the measurement, keeps stable keys for CSV and MCP, and cannot hold duplicates.
- **`PUT` is a full replace**, like every other optional field: the stored rows become exactly the non-null entries sent. The collector endpoint and the MCP `list_measurements` return the map with the measurement.
- **Visibility.** Registro shows a joint's scale when the joint is tracked or the stored record holds a value for it, so untracking keeps the values and shows them, filled and editable, on the records that have them. The web form sends stored values of untracked joints back on save, which is how they survive the full replace (ADR 0052). "Como você está" shows when any of its fields is shown. The Ajustes "Campos do registro" count stays over the optional fields only. Histórico and the Início today card show no joint pain.
- **Registro control.** One 0–5 segmented scale per shown joint, labeled "Dor · {joint label}", captioned "últimas 24h", with the ends "Sem dor" and "Dor forte" and the "anterior: N" hint of the other scales. An empty scale is not recorded, and tapping the selected segment clears it. Values carry no interpretation (ADR 0012).
- **Ajustes.** A "Dor por articulação" group on `/ajustes/campos`, after the existing groups, with one switch per catalog joint.
- **Design for the later slices.**
  - CSV has one column per joint, `joint_pain_<snake_key>` (`joint_pain_knee_right`), exported for every catalog joint. On import an empty cell keeps the stored value (ADR 0049), so a joint's pain cannot be cleared by CSV.
  - Weekly averages are computed per joint over the days that have a value.
  - Início shows one week row per tracked joint and Tendências one metric per tracked joint (one line at a time, ADR 0030); a joint that is stored but not tracked appears in neither.

## Consequences

- ADR 0053's "Joint pain is left out" point is replaced by this decision; its other points stand.
- Joint pain threads through the data model, the API, the collector and MCP, Registro and Ajustes first, then CSV, Início and Tendências.
- Alternatives not taken: a single score (ADR 0053), a column per joint on `measurements` (a catalog change would need a migration each time), a JSON column (not constrained or queryable per joint), joint keys in the optional-field union (see above) and a list of `{ joint, level }` objects on the wire (allows duplicates).
