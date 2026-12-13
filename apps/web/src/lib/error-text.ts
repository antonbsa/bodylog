import type { ErrorCode, ErrorParams } from "@contracts/http"
import { ApiError } from "@errors"
import { formatInputNumber } from "@/lib/number-format"
import { formatDisplayDateFromIso } from "@/lib/date-format"

type ErrorText = { action: string; message: string }

/** What a request shows when the server sent no structured error; a typo here fails typecheck instead of showing the generic text. */
export type FallbackErrorCode =
  | "LOAD_DASHBOARD_FAILED"
  | "LOAD_HISTORY_FAILED"
  | "LOAD_MEASUREMENT_FAILED"
  | "SAVE_MEASUREMENT_FAILED"
  | "DELETE_MEASUREMENT_FAILED"
  | "EXPORT_CSV_FAILED"
  | "IMPORT_CSV_FAILED"
  | "IMPORT_RESPONSE_INVALID"
  | "ENABLE_REMINDER_FAILED"
  | "DISABLE_REMINDER_FAILED"
  | "SAVE_PROFILE_FAILED"
  | "DEV_LOGIN_FAILED"
  | "LOGIN_FAILED"
  | "LOGOUT_FAILED"
  | "LOAD_TRENDS_FAILED"
  | "LOAD_GOAL_HISTORY_FAILED"
  | "LOAD_GOAL_FAILED"
  | "SAVE_GOAL_FAILED"
  | "END_GOAL_FAILED"
  | "LOAD_API_TOKENS_FAILED"
  | "CREATE_API_TOKEN_FAILED"
  | "REVOKE_API_TOKEN_FAILED"

/** Codes the web raises itself: the request fallbacks, a form-only check and the generic text. Never in the server `ErrorCode` enum. */
type WebErrorCode =
  | FallbackErrorCode
  | "GOAL_DEADLINE_REQUIRED"
  | "GENERIC_ERROR"

// Flat pt-BR strings with `{param}` placeholders, the shape of the i18n catalog (ADR 0056). `CSV_INVALID_ROWS_ONE` is the singular of `CSV_INVALID_ROWS`.
const ERROR_TEXTS = {
  INTERNAL_ERROR: {
    action: "Tente novamente. Se o problema continuar, revise os logs.",
    message: "Erro interno inesperado.",
  },
  SERVICE_UNAVAILABLE: {
    action: "Verifique se o serviço está disponível e tente novamente.",
    message: "Serviço indisponível no momento.",
  },
  METHOD_NOT_ALLOWED: {
    action: "Verifique se o método HTTP usado é compatível com a rota.",
    message: "Método não permitido para este endpoint.",
  },
  VALIDATION_FAILED: {
    action: "Revise os dados enviados e tente novamente.",
    message: "Dados inválidos.",
  },
  RESOURCE_NOT_FOUND: {
    action: "Verifique o identificador e tente novamente.",
    message: "Recurso não encontrado.",
  },
  ROUTE_NOT_FOUND: {
    action: "Verifique o endereço e tente novamente.",
    message: "Rota não encontrada.",
  },
  SESSION_INVALID: {
    action: "Entre novamente para continuar.",
    message: "Sessão inválida ou expirada.",
  },
  API_TOKEN_INVALID: {
    action: "Envie o cabeçalho Authorization: Bearer <token>.",
    message: "Token de API inválido ou ausente.",
  },
  DUPLICATE_API_TOKEN_NAME: {
    action: "Escolha outro nome para o token.",
    message: "Já existe um token com esse nome.",
  },
  INVALID_API_TOKEN_NAME: {
    action: "Use um nome de 1 a {max} caracteres.",
    message: "Nome do token inválido.",
  },
  API_TOKEN_LIMIT_REACHED: {
    action: "Revogue um token para criar outro.",
    message: "Você já tem {max} tokens.",
  },
  INVALID_DATE: {
    action: "Use uma data real do calendário no formato YYYY-MM-DD.",
    message: "Data inválida.",
  },
  INVALID_GOALS_RANGE: {
    action: "Use uma data inicial anterior ou igual à data final.",
    message: "Período inválido.",
  },
  INVALID_GOAL_START_DATE: {
    action: "Revise os dados da meta e tente novamente.",
    message: "Informe uma data de início válida, que não seja no futuro.",
  },
  INVALID_MEASUREMENT_ID: {
    action: "Atualize o histórico e tente novamente.",
    message: "Identificador da medida inválido.",
  },
  INVALID_MEASUREMENT_INPUT: {
    action: "Revise os campos da medida e tente novamente.",
    message: "Dados da medida inválidos.",
  },
  INVALID_MEASUREMENTS_QUERY: {
    action: "Revise os filtros de listagem e tente novamente.",
    message: "Parâmetros de listagem inválidos.",
  },
  INVALID_PROFILE_INPUT: {
    action: "Revise os dados do perfil e tente novamente.",
    message: "Dados do perfil inválidos.",
  },
  INVALID_PUSH_SUBSCRIPTION: {
    action: "Ative o lembrete de novo e tente outra vez.",
    message: "Inscrição de notificações inválida.",
  },
  API_TOKEN_NOT_FOUND: {
    action: "Atualize a lista de tokens e tente novamente.",
    message: "Token não encontrado.",
  },
  GOAL_NOT_FOUND: {
    action: "Defina uma meta e tente novamente.",
    message: "Você não tem uma meta ativa.",
  },
  MEASUREMENT_NOT_FOUND: {
    action: "Atualize o histórico e tente novamente.",
    message: "Medida não encontrada.",
  },
  CSV_FILE_REQUIRED: {
    action: "Selecione um arquivo CSV válido e tente novamente.",
    message: "Arquivo CSV obrigatório.",
  },
  CSV_EMPTY: {
    action: "Revise o arquivo CSV e tente novamente.",
    message: "O arquivo CSV está vazio.",
  },
  CSV_UNREADABLE: {
    action:
      "Verifique se as aspas das células estão fechadas e tente novamente.",
    message: "Não foi possível ler o arquivo CSV.",
  },
  CSV_MISSING_COLUMN: {
    action:
      'Inclua uma coluna chamada "{column}" (ou "{alternative}") e tente novamente.',
    message: 'A coluna obrigatória "{column}" não foi encontrada.',
  },
  CSV_DUPLICATE_COLUMN: {
    action: "Mantenha apenas uma delas no arquivo e tente novamente.",
    message: 'As colunas "{first}" e "{second}" representam o mesmo campo.',
  },
  CSV_NO_VALID_ROWS: {
    action: "Revise o arquivo CSV e tente novamente.",
    message: "O arquivo não tem medidas válidas para importar.",
  },
  CSV_INVALID_ROWS: {
    action: "Corrija o arquivo ou pule as linhas inválidas na importação.",
    message:
      "O arquivo tem {count} linhas inválidas. Nenhuma medida foi importada.",
  },
  CSV_INVALID_ROWS_ONE: {
    action: "Corrija o arquivo ou pule as linhas inválidas na importação.",
    message: "O arquivo tem 1 linha inválida. Nenhuma medida foi importada.",
  },
  GOAL_TYPE_REQUIRED: {
    action: "Revise os dados da meta e tente novamente.",
    message: "Escolha Perder, Ganhar ou Manter.",
  },
  GOAL_TARGET_WEIGHT_REQUIRED: {
    action: "Revise os dados da meta e tente novamente.",
    message: "Informe o peso alvo.",
  },
  GOAL_TARGET_WEIGHT_OUT_OF_RANGE: {
    action: "Revise os dados da meta e tente novamente.",
    message: "O peso alvo precisa estar entre {min} e {max}.",
  },
  GOAL_TOLERANCE_INVALID: {
    action: "Revise os dados da meta e tente novamente.",
    message: "Informe uma tolerância maior que zero.",
  },
  GOAL_MAINTAIN_HAS_PACE: {
    action: "Revise os dados da meta e tente novamente.",
    message: "Manter peso não tem prazo nem ritmo semanal.",
  },
  GOAL_DEADLINE_AND_RATE_BOTH_SET: {
    action: "Revise os dados da meta e tente novamente.",
    message: "Escolha prazo ou ritmo semanal, não os dois.",
  },
  GOAL_DEADLINE_INVALID: {
    action: "Revise os dados da meta e tente novamente.",
    message: "Informe um prazo válido.",
  },
  GOAL_DEADLINE_NOT_FUTURE: {
    action: "Revise os dados da meta e tente novamente.",
    message: "O prazo precisa ser uma data futura.",
  },
  GOAL_WEEKLY_RATE_INVALID: {
    action: "Revise os dados da meta e tente novamente.",
    message: "Informe um ritmo semanal maior que zero.",
  },
  GOAL_WEEKLY_RATE_TOO_SMALL: {
    action: "Revise os dados da meta e tente novamente.",
    message: "Informe um ritmo semanal de pelo menos {min} kg.",
  },
  GOAL_SECONDARY_TARGET_OUT_OF_RANGE: {
    action: "Revise os dados da meta e tente novamente.",
    message: "O alvo de {metric} precisa estar entre {min} e {max}.",
  },
  GOAL_START_DATE_INVALID: {
    action: "Revise os dados da meta e tente novamente.",
    message: "Informe uma data de início válida.",
  },
  GOAL_START_DATE_IN_FUTURE: {
    action: "Revise os dados da meta e tente novamente.",
    message: "A data de início não pode ser no futuro.",
  },
  GOAL_START_BEFORE_FIRST_WEIGHT: {
    action: "Revise os dados da meta e tente novamente.",
    message:
      "A meta precisa começar a partir de {date}, data do primeiro registro de peso.",
  },
  GOAL_START_BEFORE_PREVIOUS_GOAL_END: {
    action: "Revise os dados da meta e tente novamente.",
    message:
      "A meta precisa começar depois de {date}, quando a meta anterior terminou.",
  },
  GOAL_START_AFTER_DEADLINE: {
    action: "Revise os dados da meta e tente novamente.",
    message: "A meta precisa começar antes do prazo.",
  },
  GOAL_NO_WEIGHT_RECORD: {
    action: "Revise os dados da meta e tente novamente.",
    message: "Registre uma medida antes de definir uma meta.",
  },
  GOAL_LOSE_TARGET_NOT_BELOW_CURRENT: {
    action: "Revise os dados da meta e tente novamente.",
    message:
      "Para perder peso, a meta precisa ser menor que o peso atual ({current} kg).",
  },
  GOAL_GAIN_TARGET_NOT_ABOVE_CURRENT: {
    action: "Revise os dados da meta e tente novamente.",
    message:
      "Para ganhar peso, a meta precisa ser maior que o peso atual ({current} kg).",
  },
  GOAL_SECONDARY_TARGET_EQUALS_CURRENT: {
    action: "Revise os dados da meta e tente novamente.",
    message:
      "O alvo de {metric} precisa ser diferente do valor atual ({current}).",
  },
  GOAL_DEADLINE_REQUIRED: {
    action: "Revise os dados da meta e tente novamente.",
    message: "Escolha a data do prazo.",
  },
  GENERIC_ERROR: {
    action: "Tente novamente.",
    message: "Não foi possível concluir a ação.",
  },
  LOAD_DASHBOARD_FAILED: {
    action: "Atualize a página e tente novamente.",
    message: "Não foi possível carregar o resumo semanal.",
  },
  LOAD_HISTORY_FAILED: {
    action: "Atualize a página e tente novamente.",
    message: "Não foi possível carregar o histórico.",
  },
  LOAD_MEASUREMENT_FAILED: {
    action: "Verifique a data selecionada e tente novamente.",
    message: "Não foi possível carregar a medida dessa data.",
  },
  SAVE_MEASUREMENT_FAILED: {
    action: "Revise os campos da medida e tente novamente.",
    message: "Não foi possível salvar a medida.",
  },
  DELETE_MEASUREMENT_FAILED: {
    action: "Atualize o histórico e tente novamente.",
    message: "Não foi possível excluir a medida.",
  },
  EXPORT_CSV_FAILED: {
    action: "Tente exportar novamente em instantes.",
    message: "Não foi possível exportar o CSV.",
  },
  IMPORT_CSV_FAILED: {
    action: "Revise o arquivo CSV e tente novamente.",
    message: "Não foi possível importar o CSV.",
  },
  IMPORT_RESPONSE_INVALID: {
    action: "Tente importar o arquivo novamente.",
    message: "A resposta da importação está inválida.",
  },
  ENABLE_REMINDER_FAILED: {
    action: "Verifique sua conexão e tente novamente.",
    message: "Não foi possível ativar o lembrete.",
  },
  DISABLE_REMINDER_FAILED: {
    action: "Verifique sua conexão e tente novamente.",
    message: "Não foi possível desativar o lembrete.",
  },
  SAVE_PROFILE_FAILED: {
    action: "Verifique sua conexão e tente novamente.",
    message: "Não foi possível salvar o perfil.",
  },
  DEV_LOGIN_FAILED: {
    action: "Confira se a API local está rodando com o .env.development.",
    message: "Não foi possível entrar como dev.",
  },
  LOGIN_FAILED: {
    action: "Verifique sua conexão e tente novamente.",
    message: "Não foi possível entrar.",
  },
  LOGOUT_FAILED: {
    action: "Entre novamente e tente sair mais uma vez.",
    message: "Não foi possível encerrar a sessão.",
  },
  LOAD_TRENDS_FAILED: {
    action: "Atualize a página e tente novamente.",
    message: "Não foi possível carregar as tendências.",
  },
  LOAD_GOAL_HISTORY_FAILED: {
    action: "Atualize a página e tente novamente.",
    message: "Não foi possível carregar o histórico de metas.",
  },
  LOAD_GOAL_FAILED: {
    action: "Atualize a página e tente novamente.",
    message: "Não foi possível carregar a meta.",
  },
  SAVE_GOAL_FAILED: {
    action: "Tente novamente.",
    message: "Não foi possível salvar a meta.",
  },
  END_GOAL_FAILED: {
    action: "Tente novamente.",
    message: "Não foi possível encerrar a meta.",
  },
  LOAD_API_TOKENS_FAILED: {
    action: "Atualize a página e tente novamente.",
    message: "Não foi possível carregar os tokens.",
  },
  CREATE_API_TOKEN_FAILED: {
    action: "Tente novamente.",
    message: "Não foi possível criar o token.",
  },
  REVOKE_API_TOKEN_FAILED: {
    action: "Tente novamente.",
    message: "Não foi possível revogar o token.",
  },
} as const satisfies Record<
  ErrorCode | WebErrorCode | "CSV_INVALID_ROWS_ONE",
  ErrorText
>

const METRIC_LABELS: Record<string, string> = {
  bodyFat: "gordura corporal",
  muscle: "músculo",
  waist: "cintura",
}

/** Params arrive raw and locale-neutral; the text shows numbers with a decimal comma, dates as DD/MM/AAAA and metrics by their pt-BR label. */
function formatParam(key: string, value: string | number): string {
  if (typeof value === "number") {
    return formatInputNumber(value)
  }

  if (key === "date") {
    return formatDisplayDateFromIso(value)
  }

  if (key === "metric") {
    return METRIC_LABELS[value] ?? value
  }

  return value
}

function interpolate(template: string, params: ErrorParams = {}): string {
  return template.replace(/\{(\w+)\}/g, (placeholder, key: string) => {
    const value = params[key]

    return value === undefined ? placeholder : formatParam(key, value)
  })
}

function isKnownCode(code: string): code is keyof typeof ERROR_TEXTS {
  return Object.hasOwn(ERROR_TEXTS, code)
}

/** The pt-BR text of an error code; a code this web build doesn't know (a newer server's) gets the generic text. */
export function resolveErrorText(
  code: string,
  params?: ErrorParams,
): ErrorText {
  const key =
    code === "CSV_INVALID_ROWS" && params?.count === 1
      ? "CSV_INVALID_ROWS_ONE"
      : code
  const text = isKnownCode(key) ? ERROR_TEXTS[key] : ERROR_TEXTS.GENERIC_ERROR

  return {
    action: interpolate(text.action, params),
    message: interpolate(text.message, params),
  }
}

/** What the UI shows for a failed request: the server's error or the request's fallback by code, the generic text for anything else. */
export function formatApiErrorMessage(error: unknown): string {
  const { action, message } =
    error instanceof ApiError
      ? resolveErrorText(error.code, error.params)
      : ERROR_TEXTS.GENERIC_ERROR

  return `${message} ${action}`
}
