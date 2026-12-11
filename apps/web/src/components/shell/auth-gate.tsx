import { Outlet } from "react-router"

import { LoadingText } from "@/components/loading-text"
import { useSession } from "@/hooks/use-session"
import { LoginScreen } from "@/routes/login"

export function AuthGate() {
  const { status } = useSession()

  if (status === "checking") {
    return (
      <main className="grid flex-1 place-items-center text-muted-foreground">
        <p>
          <LoadingText>Carregando…</LoadingText>
        </p>
      </main>
    )
  }

  return status === "authenticated" ? <Outlet /> : <LoginScreen />
}
