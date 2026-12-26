import type { ReactNode } from "react"
import { CaretRight } from "@phosphor-icons/react/dist/csr/CaretRight"
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"

import { Button } from "@/components/busy-button"
import { useLanguage } from "@/hooks/use-language"
import type { CsvImportPreview } from "@contracts/measurements"
import { formatDisplayDateFromIso } from "@/lib/date-format"
import {
  describeImportErrorGroup,
  getImportAction,
  groupImportErrors,
} from "@/routes/settings/data/lib/csv-import-summary"

type ImportPreviewDialogProps = {
  isImporting: boolean
  onCancel: () => void
  onConfirm: (skipInvalid: boolean) => void
  preview: CsvImportPreview | null
}

type Detail = {
  items: Array<{ key: string; label: string; value?: string }>
  subtitle: string
  title: string
}

/** What the import would do, shown before anything is written. */
export function ImportPreviewDialog({
  isImporting,
  onCancel,
  onConfirm,
  preview,
}: ImportPreviewDialogProps) {
  const { language, t } = useLanguage()
  const action = preview ? getImportAction(preview, t) : null

  return (
    <Dialog
      onOpenChange={(open) => {
        if (!open && !isImporting) {
          onCancel()
        }
      }}
      open={preview !== null}
    >
      <DialogContent
        aria-describedby={undefined}
        className="flex flex-col overflow-y-hidden"
      >
        <DialogHeader>
          <DialogTitle>{t("settings.import.title")}</DialogTitle>
        </DialogHeader>

        {preview && (
          <div className="-mr-6 grid min-h-0 flex-1 gap-3 overflow-y-auto pr-6">
            <p className="text-xs text-muted-foreground">
              {preview.period
                ? t("settings.import.period", {
                    from: formatDisplayDateFromIso(
                      language,
                      preview.period.from,
                    ),
                    to: formatDisplayDateFromIso(language, preview.period.to),
                  })
                : t("settings.import.noValid")}
            </p>

            <dl className="grid grid-cols-4 gap-2">
              <Count
                label={t("settings.import.countCreated")}
                value={preview.counts.created}
              />
              <Count
                label={t("settings.import.countUpdated")}
                value={preview.counts.updated}
              />
              <Count
                label={t("settings.import.countNoMeasurement")}
                value={preview.counts.noMeasurement}
              />
              <Count
                label={t("settings.import.countInvalid")}
                value={preview.counts.invalid}
              />
            </dl>

            {preview.ignoredColumns.length > 0 && (
              <p className="text-xs text-muted-foreground">
                {t("settings.import.ignoredColumns", {
                  columns: preview.ignoredColumns.join(", "),
                })}
              </p>
            )}

            {preview.updatedDates.length > 0 && (
              <ul className="divide-y divide-border overflow-hidden rounded-lg bg-muted">
                <li>
                  <DetailRow
                    count={t("settings.import.dates", {
                      count: preview.updatedDates.length,
                    })}
                    detail={{
                      items: preview.updatedDates.map((date) => ({
                        key: date,
                        label: formatDisplayDateFromIso(language, date),
                      })),
                      subtitle: t("settings.import.updatedDates.subtitle"),
                      title: t("settings.import.updatedDates.title"),
                    }}
                  >
                    <strong>{t("settings.import.updatedDates.title")}</strong>
                  </DetailRow>
                </li>
              </ul>
            )}
            {preview.invalidRows.length > 0 && (
              <section aria-labelledby="import-invalid-heading">
                <h3
                  className="mb-2 text-base font-semibold"
                  id="import-invalid-heading"
                >
                  {t("settings.import.invalidRows.title")}
                </h3>
                <ul className="divide-y divide-border overflow-hidden rounded-lg bg-muted">
                  {groupImportErrors(preview.invalidRows).map((group) => {
                    const { hint, title } = describeImportErrorGroup(group)

                    return (
                      <li key={`${group.column}-${group.message}`}>
                        <DetailRow
                          count={t("settings.import.rows", {
                            count: group.errors.length,
                          })}
                          detail={{
                            items: group.errors.map((error, index) => ({
                              key: `${error.row}-${index}`,
                              label: t("settings.import.row", {
                                row: error.row,
                              }),
                              value: error.value,
                            })),
                            subtitle: hint,
                            title,
                          }}
                        >
                          <strong>{title}</strong>
                          {hint && (
                            <span className="text-xs text-destructive">
                              {hint}
                            </span>
                          )}
                        </DetailRow>
                      </li>
                    )
                  })}
                </ul>
              </section>
            )}
          </div>
        )}

        <DialogFooter>
          <Button
            disabled={isImporting}
            onClick={onCancel}
            type="button"
            variant="secondary"
          >
            {t("common.cancel")}
          </Button>
          {action && (
            <Button
              busy={isImporting}
              busyLabel={t("settings.import.importing")}
              disabled={isImporting}
              onClick={() => onConfirm(action.skipInvalid)}
              type="button"
            >
              {action.label}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Count({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg bg-muted px-1 py-2 text-center">
      <dd className="text-xl font-semibold">{value}</dd>
      <dt className="text-xs text-muted-foreground">{label}</dt>
    </div>
  )
}

/** A full-width row that opens the complete list in a sheet or a second dialog, so the preview keeps one row per group however long the list is. */
function DetailRow({
  children,
  count,
  detail,
}: {
  children: ReactNode
  count: string
  detail: Detail
}) {
  const { t } = useLanguage()

  return (
    <Sheet wide="dialog">
      <SheetTrigger asChild>
        {/* eslint-disable-next-line no-restricted-syntax -- the preview's detail row has its own padding, pressed state and text sizes */}
        <button
          className="flex min-h-control w-full items-center gap-2 px-3 text-left text-base outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset active:bg-border"
          type="button"
        >
          <span className="flex min-w-0 flex-1 flex-col">{children}</span>
          <span className="shrink-0 text-sm text-muted-foreground tabular-nums">
            {count}
          </span>
          <CaretRight
            aria-hidden
            className="shrink-0 text-muted-foreground"
            size={20}
            weight="bold"
          />
        </button>
      </SheetTrigger>
      <SheetContent aria-describedby={undefined} className="flex flex-col">
        <SheetHeader>
          <SheetTitle>{detail.title}</SheetTitle>
          {detail.subtitle && (
            <p className="text-xs text-muted-foreground">{detail.subtitle}</p>
          )}
        </SheetHeader>
        <ul className="-mr-4 min-h-0 flex-1 divide-y divide-border overflow-y-auto pr-4 tabular-nums">
          {detail.items.map((item) => (
            <li
              className="flex justify-between gap-3 py-3 text-base"
              key={item.key}
            >
              <span>{item.label}</span>
              {item.value !== undefined && (
                <span className="min-w-0 text-right wrap-anywhere text-muted-foreground">
                  {item.value}
                </span>
              )}
            </li>
          ))}
        </ul>
        <SheetFooter>
          <SheetClose asChild>
            <Button type="button" variant="secondary">
              {t("common.close")}
            </Button>
          </SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
