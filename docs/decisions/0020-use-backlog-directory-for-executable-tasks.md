---
status: Superseded
area: process
superseded-by: ["0021"]
---

# 0020 — Use Backlog Directory for Executable Tasks

## Status

Superseded by `0021-use-markdown-tasks-under-specs.md`

## Context

The project uses lightweight SDD. Earlier structure experiments separated durable documentation from executable task tracking.

## Decision

This historical decision chose a separate backlog directory for executable implementation tasks.

## Consequences

This decision is no longer current. It was superseded because the project is small and does not need a separate backlog tool or directory. Executable V1 task files now live under [`specs/v1/tasks/`](https://github.com/antonbsa/bodylog/tree/v0.5.0/specs/v1/tasks).
