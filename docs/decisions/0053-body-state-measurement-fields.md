---
status: Accepted
area: product
---

# 0053 — Body-state Measurement Fields

## Status

Accepted

## Context

The owner's training and diet plan reads body-state signals that no measurement field or other source captures: joint pain (the pain criterion and the persistent-pain deload signal), out-of-gym energy and focus (deload signals), a weigh-in taken outside the protocol (the one accepted reason to discard it), illness (explains low disposition and a bad week before calling it training fatigue) and alcohol (explains noise in weight, bioimpedance and sleep; FatSecret logs it only on premium and only as an exact amount). ADR 0032 added the manual fields and ADR 0052 made optional fields hideable per account.

## Decision

- **Five optional fields, all off by default.** They join the optional fields of ADR 0052 but not its NULL default set, so every account, including those with a NULL list, sees them only after enabling them in Ajustes.

  | Field         | Type                                                              | Registro control                          | Caption                                                             |
  | ------------- | ----------------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------------- |
  | `jointPain`   | integer 0–5                                                       | segmented, "Sem dor" to "Dor forte"       | últimas 24h                                                         |
  | `energy`      | integer 1–5                                                       | segmented, "Sem energia" to "Com energia" | ontem, ao longo do dia                                              |
  | `alcohol`     | integer 0–3: none, little (1–2 doses), moderate (3–4), a lot (5+) | segmented                                 | ontem; 1 dose = lata de cerveja, taça de vinho ou dose de destilado |
  | `offProtocol` | flag                                                              | switch "Pesagem fora do padrão"           | outro horário, após comer/beber/treinar ou outra balança            |
  | `sick`        | flag                                                              | switch "Doente / com sintomas"            | none                                                                |

- **Flags are `true` or `null`.** Unchecked means null, never `false`: the API accepts `true`, `false`, `null` or omitted and stores `false` as null, and responses return `true` or `null`. The database column holds 1 or NULL.
- **No "previous day" prefix in field names.** Like `sleepHours`, the "ontem" and "últimas 24h" meaning lives in the UI caption and in the measurements reference.
- **Admission rule.** A new field enters only if a rule of the user's training or diet plan reads it and no other source captures it (training and cardio come from Liftosaur, kcal from FatSecret, steps from the phone).
- **Non-Goal narrowed.** The product Non-Goal reads "training or diet tracking (except alcohol intake as a measurement-noise explainer)". Alcohol is recorded only to explain measurement noise, never as diet tracking.
- **The weigh-in protocol.** A weigh-in is in protocol when taken in the morning, fasting, after the bathroom, before drinking water or training, on the usual scale; anything else is off-protocol. Disposição gets the caption "agora, ao acordar" so it reads apart from Energia, which covers the previous day.
- **Off-protocol records are information, not exclusions.** A measurement flagged off-protocol still enters every average, trend and comparison; consumers such as the gym-tracker sync decide what to discard (ADRs 0012, 0031).
- **Averages and charts.** Weekly averages, the Início week card and the Tendências picker include `jointPain`, `energy` and `alcohol`; the two flags enter neither.
- **Energy trial.** `energy` runs for 4 weeks from the production release that ships it. At the end, compare it with `disposition` on the same days: if they are equal or within ±1 on at least 80% of the days, remove `energy` (a migration dropping the column, and this ADR amended); otherwise it stays.

## Consequences

- Each new field is threaded through the same layers as the existing optional fields: data model, API, CSV export and import, the collector and MCP, Registro, Ajustes, Início, Tendências and Histórico (flag icons only).
- CSV import reads a flag from `1`, `true`, `sim` or `x`; an empty cell keeps the stored value (ADR 0049), so a flag cannot be cleared by CSV.
- Alternatives not taken: water intake (an imprecise retrospective estimate), a joint-pain region field (notes cover it and no plan rule reads the region), a status-tags field (the future idea "Measurement Status Tags" can absorb the two flags later), and excluding off-protocol measurements from calculations (hides information consumers may want).
- Previously dropped candidates stay dropped: sleep quality, hunger, steps, training and kcal, and stress and motivation as separate fields.
