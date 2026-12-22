import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import { Info } from "@phosphor-icons/react/dist/csr/Info"

import { Button } from "@/components/busy-button"
import { useLanguage } from "@/hooks/use-language"
import { IconButton } from "@/components/ui/icon-button"

/** Info button beside "Import CSV" that explains the accepted file format. */
export function CsvFormatDialog() {
  const { t } = useLanguage()

  return (
    <Dialog>
      <DialogTrigger asChild>
        <IconButton
          aria-label={t("settings.csvFormat.title")}
          className="-mr-3"
        >
          <Info aria-hidden weight="bold" />
        </IconButton>
      </DialogTrigger>
      <DialogContent aria-describedby={undefined}>
        <DialogHeader>
          <DialogTitle>{t("settings.csvFormat.title")}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-3 text-sm text-muted-foreground">
          <p className="text-base text-foreground">
            {t("settings.csvFormat.requiredIntro")}{" "}
            <strong className="font-semibold">
              {t("settings.csvFormat.requiredDate")}
            </strong>{" "}
            {t("settings.csvFormat.requiredAnd")}{" "}
            <strong className="font-semibold">
              {t("settings.csvFormat.requiredWeight")}
            </strong>
            . {t("settings.csvFormat.dates")}
          </p>
          <p>{t("settings.csvFormat.recognized")}</p>
          <p>{t("settings.csvFormat.numbers")}</p>
          <p>{t("settings.csvFormat.ignored")}</p>
          <p>{t("settings.csvFormat.preview")}</p>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button type="button" variant="secondary">
              {t("common.close")}
            </Button>
          </DialogClose>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
