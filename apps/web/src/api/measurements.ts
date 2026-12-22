import {
  api,
  createFallbackApiError,
  request,
  throwApiError,
} from "@/api/client"
import type {
  CsvImportPreview,
  CsvImportResult,
  Measurement,
  ListedMeasurement,
  MeasurementInput,
  MeasurementListResponse,
  MeasurementLookup,
  MeasurementSaveResponse,
} from "@contracts/measurements"

export async function listMeasurements(options: {
  from?: string
  limit: number
  offset?: number
  to?: string
}): Promise<ListedMeasurement[]> {
  const query = new URLSearchParams({
    limit: String(options.limit),
    offset: String(options.offset ?? 0),
  })

  if (options.from) {
    query.set("from", options.from)
  }

  if (options.to) {
    query.set("to", options.to)
  }

  const payload = await request<MeasurementListResponse>(
    `/api/measurements?${query}`,
    { method: "GET" },
    "LOAD_HISTORY_FAILED",
  )

  return payload.items
}

export async function getMeasurementByDate(
  date: string,
): Promise<MeasurementLookup | null> {
  const response = await api(`/api/measurements/by-date/${date}`, {
    method: "GET",
  })

  if (response.status === 404) {
    return null
  }

  if (!response.ok) {
    await throwApiError(response, "LOAD_MEASUREMENT_FAILED")
  }

  return (await response.json()) as MeasurementLookup
}

export async function saveMeasurementByDate(
  date: string,
  input: MeasurementInput,
): Promise<Measurement> {
  const payload = await request<MeasurementSaveResponse>(
    `/api/measurements/by-date/${date}`,
    {
      body: JSON.stringify(input),
      headers: { "content-type": "application/json" },
      method: "PUT",
    },
    "SAVE_MEASUREMENT_FAILED",
  )

  return payload.item
}

export async function deleteMeasurement(id: string): Promise<void> {
  await request<unknown>(
    `/api/measurements/${id}`,
    { method: "DELETE" },
    "DELETE_MEASUREMENT_FAILED",
  )
}

export async function exportMeasurementsCsv(): Promise<Blob> {
  const response = await api("/api/export/csv", { method: "GET" })

  if (!response.ok) {
    await throwApiError(response, "EXPORT_CSV_FAILED")
  }

  return response.blob()
}

async function postCsv<T>(
  path: string,
  file: File,
  skipInvalid: boolean,
): Promise<T> {
  const formData = new FormData()

  formData.append("file", file)

  if (skipInvalid) {
    formData.append("skipInvalid", "true")
  }

  const response = await api(path, { body: formData, method: "POST" })

  if (!response.ok) {
    await throwApiError(response, "IMPORT_CSV_FAILED")
  }

  const payload = (await response.json().catch(() => null)) as T | null

  if (!payload) {
    throw createFallbackApiError("IMPORT_RESPONSE_INVALID")
  }

  return payload
}

/** Validates the file on the server without writing anything. */
export function previewMeasurementsCsv(file: File): Promise<CsvImportPreview> {
  return postCsv("/api/import/csv/preview", file, false)
}

export function importMeasurementsCsv(
  file: File,
  options: { skipInvalid: boolean },
): Promise<CsvImportResult> {
  return postCsv("/api/import/csv", file, options.skipInvalid)
}
