---
status: Accepted
area: product
amends: ["0053"]
amended-by: ["0073"]
---

# 0058 — Joint Pain per Joint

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

- **Levels 1–5, no 0.** A level records pain the user felt in a joint over the last 24 hours, from 1 (leve) to 5 (forte). A joint without pain is simply not picked, so there is no "no pain" level to choose, and a joint without a level is not recorded.
- **Storage in a child table.** `measurement_joint_pain` has `measurement_id` (FK to `measurements(id)`, `ON DELETE CASCADE`), `joint` (TEXT, a catalog key) and `level` (INTEGER, CHECK 1–5), with primary key `(measurement_id, joint)`. A joint without a row is not recorded. The table has no `user_id`: user scope goes through the measurement, so every read and write filters on measurements owned by the repository's user (ADR 0044).
- **Joints are picked per record, in Registro.** There is no per-account list of joints: Ajustes does not choose joints, and each record holds whichever joints the user picked that day. Pain comes and goes by joint, so a standing list would ask about joints that don't hurt today and miss the one that does.
- **One optional field, `jointPain`.** "Dor articular" joins the optional fields of ADR 0052 and ADR 0053 (so Ajustes lists it in "Como você está" and counts it), hidden until the account turns it on, like every field added after the default set. As with the other fields, a record holding joint pain shows the field in Registro even when it is hidden.
- **Wire shape: a `jointPain` map**, `{ "kneeRight": 2 }`. Reads return a sparse map holding only the recorded joints (`{}` when none). Input accepts catalog key → integer 1–5 or `null`; `null` or an omitted key means not recorded, an unknown key or an out-of-range value is `INVALID_MEASUREMENT_INPUT`, and omitting `jointPain` is the same as `{}`. A map matches the flat style of the measurement, keeps stable keys for CSV and MCP, and cannot hold duplicates.
- **`PUT` is a full replace**, like every other optional field: the stored rows become exactly the non-null entries sent. The collector endpoint and the MCP `list_measurements` return the map with the measurement.
- **Registro control.** In "Como você está", a "Dor articular" row (captioned "últimas 24h") with an "Adicionar" button that opens a bottom sheet listing the catalog with a check per joint, where any number can be picked (the same sheet pattern as the Tendências metric picker). Each picked joint gets a 1–5 segmented scale labeled with the joint's name, with "Leve" and "Forte" under the ends and the "anterior: N" hint of the other scales, listed in catalog order. A loaded record shows its recorded joints already picked. A picked joint left without a level, or whose selected segment is tapped again, is not recorded; unpicking a joint drops its level. Values carry no interpretation (ADR 0012). Histórico and the Início today card show no joint pain.
- **Design for the later slices.**
  - CSV has one column per joint, `joint_pain_<snake_key>` (`joint_pain_knee_right`), exported for every catalog joint. On import an empty cell keeps the stored value (ADR 0049), so a joint's pain cannot be cleared by CSV.
  - Weekly averages are computed per joint over the days that have a value.
  - Início shows one week row per joint with a level in the weeks it compares, and Tendências one "Dor articular" metric with a select of the joints with a level in the account's records, in catalog order (one line at a time, ADR 0030).

## Consequences

- ADR 0053's "Joint pain is left out" point is replaced by this decision; its other points stand.
- Joint pain threads through the data model, the API, the collector and MCP and Registro first, then CSV, Início and Tendências.
- Alternatives not taken: a single score (ADR 0053), a column per joint on `measurements` (a catalog change would need a migration each time), a JSON column (not constrained or queryable per joint), a per-account list of tracked joints chosen in Ajustes (asks about joints that don't hurt that day), a 0 "sem dor" level (a joint without pain is just not picked) and a list of `{ joint, level }` objects on the wire (allows duplicates).
