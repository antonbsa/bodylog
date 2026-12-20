import { useEffect } from "react"
import { Outlet } from "react-router"
import { useQueryClient } from "@tanstack/react-query"

import { resetSessionCache } from "@/api/query-keys"
import { LoadingText } from "@/components/loading-text"
import { useLanguage } from "@/hooks/use-language"
import { useOutboxSync } from "@/hooks/use-outbox-sync"
import { useSession } from "@/hooks/use-session"
import { LoginScreen } from "@/routes/login"
import { NoConnectionScreen } from "@/routes/no-connection"

/** Sends the queued changes while the app is open and signed in. */
function OutboxSync() {
  useOutboxSync()

  return null
}

export function AuthGate() {
  const { retry, status } = useSession()
  const { t } = useLanguage()
  const queryClient = useQueryClient()

  // Whatever the last user's cache held must not show to the next one who signs in on this device.
  useEffect(() => {
    if (status === "unauthenticated") {
      resetSessionCache(queryClient)
    }
  }, [queryClient, status])

  if (status === "checking") {
    return (
      <main className="grid flex-1 place-items-center text-muted-foreground">
        <p>
          <LoadingText>{t("common.loading")}</LoadingText>
        </p>
      </main>
    )
  }

  if (status === "offline") {
    return <NoConnectionScreen onRetry={retry} />
  }

  return status === "authenticated" ? (
    <>
      <OutboxSync />
      <Outlet />
    </>
  ) : (
    <LoginScreen />
  )
}
