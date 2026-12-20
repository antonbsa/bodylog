import { Button } from "@/components/busy-button"
import { useLanguage } from "@/hooks/use-language"
import {
  AuthShell,
  Eyebrow,
  authTitleClass,
} from "@/components/shell/auth-shell"

/** Shown when the session check got no answer and the device has no stored user to open the app with. */
export function NoConnectionScreen({ onRetry }: { onRetry: () => void }) {
  const { t } = useLanguage()

  return (
    <AuthShell>
      <section className="grid gap-4" aria-labelledby="no-connection-title">
        <Eyebrow />
        <h1 className={authTitleClass} id="no-connection-title">
          {t("noConnection.title")}
        </h1>
        <p className="text-base text-muted-foreground">
          {t("noConnection.text")}
        </p>
        <Button onClick={onRetry} type="button">
          {t("common.retry")}
        </Button>
      </section>
    </AuthShell>
  )
}
