import { describe, expect, it } from "vitest"

import {
  formatApiErrorMessage,
  resolveErrorText,
} from "../../apps/web/src/lib/error-text"
import { ApiError, createFallbackApiError } from "../../infra/errors"

const GENERIC = "Não foi possível concluir a ação. Tente novamente."

function apiError(code: string, params?: Record<string, number | string>) {
  return new ApiError({
    action: "English action",
    code,
    message: "English message",
    name: "ValidationError",
    params,
    statusCode: 400,
  })
}

describe("formatApiErrorMessage", () => {
  it("shows the pt-BR message and action of a known code, not the API text", () => {
    expect(formatApiErrorMessage(apiError("INVALID_DATE"))).toBe(
      "Data inválida. Use uma data real do calendário no formato YYYY-MM-DD.",
    )
  })

  it("fills placeholders from params", () => {
    expect(
      formatApiErrorMessage(apiError("API_TOKEN_LIMIT_REACHED", { max: 3 })),
    ).toBe("Você já tem 3 tokens. Revogue um token para criar outro.")
    expect(
      formatApiErrorMessage(
        apiError("CSV_MISSING_COLUMN", {
          alternative: "weight_kg",
          column: "Peso",
        }),
      ),
    ).toBe(
      'A coluna obrigatória "Peso" não foi encontrada. Inclua uma coluna chamada "Peso" (ou "weight_kg") e tente novamente.',
    )
  })

  it("formats numbers with a decimal comma, dates as DD/MM/AAAA and metrics by label", () => {
    expect(
      resolveErrorText("GOAL_LOSE_TARGET_NOT_BELOW_CURRENT", { current: 72.66 })
        .message,
    ).toBe(
      "Para perder peso, a meta precisa ser menor que o peso atual (72,66 kg).",
    )
    expect(
      resolveErrorText("GOAL_START_BEFORE_PREVIOUS_GOAL_END", {
        date: "2026-06-10",
      }).message,
    ).toBe(
      "A meta precisa começar depois de 10/06/2026, quando a meta anterior terminou.",
    )
    expect(
      resolveErrorText("GOAL_SECONDARY_TARGET_OUT_OF_RANGE", {
        max: 80,
        metric: "bodyFat",
        min: 1,
      }).message,
    ).toBe("O alvo de gordura corporal precisa estar entre 1 e 80.")
    expect(
      resolveErrorText("GOAL_WEEKLY_RATE_TOO_SMALL", { min: 0.01 }).message,
    ).toBe("Informe um ritmo semanal de pelo menos 0,01 kg.")
  })

  it("uses the singular text for one invalid CSV row", () => {
    expect(resolveErrorText("CSV_INVALID_ROWS", { count: 1 }).message).toBe(
      "O arquivo tem 1 linha inválida. Nenhuma medida foi importada.",
    )
    expect(resolveErrorText("CSV_INVALID_ROWS", { count: 2 }).message).toBe(
      "O arquivo tem 2 linhas inválidas. Nenhuma medida foi importada.",
    )
  })

  it("resolves a web-only fallback code", () => {
    expect(
      formatApiErrorMessage(createFallbackApiError("SAVE_GOAL_FAILED")),
    ).toBe("Não foi possível salvar a meta. Tente novamente.")
  })

  it("shows the generic text for an unknown code, even with a structured body", () => {
    expect(formatApiErrorMessage(apiError("SOMETHING_NEW"))).toBe(GENERIC)
    expect(formatApiErrorMessage(apiError("toString"))).toBe(GENERIC)
  })

  it("shows the generic text for an error that isn't an ApiError", () => {
    expect(formatApiErrorMessage(new Error("boom"))).toBe(GENERIC)
    expect(formatApiErrorMessage(undefined)).toBe(GENERIC)
  })
})
