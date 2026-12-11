import { Button } from "@/components/Button"
import { useTabNavigate } from "@/hooks/useTabNavigate"
import {
  AuthShell,
  Eyebrow,
  authTitleClass,
} from "@/screens/components/AuthShell"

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
