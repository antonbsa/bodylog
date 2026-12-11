import { useCallback, useEffect, useState } from "react"
import { Outlet, Route, Routes } from "react-router"
import { useQueryClient } from "@tanstack/react-query"

import { getSessionUser, logout, updateProfile } from "@/api/auth"
import { queryKeys } from "@/api/query-keys"
import { LoadingText } from "@/components/loading-text"
import { GoalScreen } from "@/screens/GoalScreen"
import { HistoryScreen } from "@/screens/HistoryScreen"
import { HomeScreen } from "@/screens/HomeScreen"
import { LoginScreen } from "@/screens/LoginScreen"
import { MeasurementFieldsScreen } from "@/screens/MeasurementFieldsScreen"
import { NotFoundScreen } from "@/screens/NotFoundScreen"
import { PrivacyScreen } from "@/screens/PrivacyScreen"
import { RegistrationScreen } from "@/screens/RegistrationScreen"
import { SettingsScreen } from "@/screens/SettingsScreen"
import { TabLayout } from "@/components/shell/tab-layout"
import { TrendsScreen } from "@/screens/TrendsScreen"
import { unsubscribeDevice } from "@/lib/push-device"
import { getTimeZoneToSync } from "@/lib/time-zone-sync"
import type { SessionUser } from "@contracts/auth"

type AuthState = "checking" | "authenticated" | "unauthenticated"

/** Stores the device's zone when it moved, so the API's "today" follows the user; a failed sync keeps the old zone. */
async function syncDeviceTimeZone(user: SessionUser): Promise<SessionUser> {
  const timeZone = getTimeZoneToSync(
    user.timeZone,
    Intl.DateTimeFormat().resolvedOptions().timeZone,
  )

  if (timeZone === null) {
    return user
  }

  return updateProfile({ timeZone }).catch(() => user)
}

export function App() {
  const queryClient = useQueryClient()
  const [authState, setAuthState] = useState<AuthState>("checking")

  // The sync finishes before any screen loads, so the first dashboard already uses the new zone.
  const hydrateSession = useCallback(
    async (isCurrent: () => boolean = () => true) => {
      const user = await getSessionUser()
      const syncedUser = user ? await syncDeviceTimeZone(user) : null

      if (!isCurrent()) {
        return
      }

      if (syncedUser) {
        queryClient.setQueryData(queryKeys.sessionUser, syncedUser)
      }

      setAuthState(syncedUser ? "authenticated" : "unauthenticated")
    },
    [queryClient],
  )

  useEffect(() => {
    let isMounted = true

    hydrateSession(() => isMounted)

    return () => {
      isMounted = false
    }
  }, [hydrateSession])

  async function handleLogout() {
    // The device unsubscribes while the session is still valid; a failure here never blocks signing out.
    await unsubscribeDevice().catch(() => undefined)
    await logout()
    queryClient.clear()
    setAuthState("unauthenticated")
  }

  return (
    <Routes>
      <Route
        element={
          authState === "checking" ? (
            <main className="grid flex-1 place-items-center text-muted-foreground">
              <p>
                <LoadingText>Carregando…</LoadingText>
              </p>
            </main>
          ) : authState === "authenticated" ? (
            <Outlet />
          ) : (
            <LoginScreen onLoginSuccess={() => hydrateSession()} />
          )
        }
      >
        <Route element={<TabLayout />}>
          <Route index element={<HomeScreen />} />
          <Route path="historico" element={<HistoryScreen />} />
          <Route path="tendencias" element={<TrendsScreen />} />
          <Route
            path="ajustes"
            element={<SettingsScreen onLogout={handleLogout} />}
          />
          <Route path="ajustes/campos" element={<MeasurementFieldsScreen />} />
        </Route>
        <Route path="registro" element={<RegistrationScreen />} />
        <Route path="meta" element={<GoalScreen />} />
      </Route>
      <Route path="privacidade" element={<PrivacyScreen />} />
      <Route path="*" element={<NotFoundScreen />} />
    </Routes>
  )
}
