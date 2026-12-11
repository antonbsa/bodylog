import { Button } from "@/components/busy-button"
import { useTabNavigate } from "@/hooks/use-tab-navigate"
import {
  AuthShell,
  Eyebrow,
  authTitleClass,
} from "@/components/shell/auth-shell"

export function NotFoundScreen() {
  const { navigate } = useTabNavigate()

  return (
    <AuthShell>
      <section className="grid gap-4" aria-labelledby="not-found-title">
        <Eyebrow />
        <h1 className={authTitleClass} id="not-found-title">
          404 Not Found
        </h1>
        <Button onClick={() => navigate("/")} type="button">
          Voltar ao início
        </Button>
      </section>
    </AuthShell>
  )
}
