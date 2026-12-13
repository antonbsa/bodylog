import { Button } from "@/components/busy-button"
import { useLanguage } from "@/hooks/use-language"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import {
  AuthShell,
  Eyebrow,
  authTitleClass,
} from "@/components/shell/auth-shell"

export function NotFoundScreen() {
  const { navigate } = useTabNavigate()
  const { t } = useLanguage()

  return (
    <AuthShell>
      <section className="grid gap-4" aria-labelledby="not-found-title">
        <Eyebrow />
        <h1 className={authTitleClass} id="not-found-title">
          {t("notFound.title")}
        </h1>
        <Button onClick={() => navigate("/")} type="button">
          {t("notFound.back")}
        </Button>
      </section>
    </AuthShell>
  )
}
