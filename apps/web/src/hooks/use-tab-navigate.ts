import { useCallback, useEffect, useRef } from "react"
import { useLocation, useNavigate } from "react-router"

import { useIsWideScreen } from "@/hooks/use-is-wide-screen"

/** Location state a full-screen page (Entry, Goal) receives, so leaving it can return to where the user came from. */
export type OriginState = {
  from: string
  /** The origin is the history entry right behind the page. */
  pushed: boolean
}

/** Reads the origin path from location state; anything but an in-app absolute path falls back to Home. */
export function readOrigin(state: unknown): string {
  const from = (state as Partial<OriginState> | null)?.from

  return typeof from === "string" && from.startsWith("/") ? from : "/"
}

/**
 * Single decision point for how the tab layout navigates. On narrow screens it replaces the history entry: the iOS edge-swipe
 * gesture follows browser history, and native tab apps never stack tab switches. Wide screens push, as any site does.
 */
export function useTabNavigate() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const isWide = useIsWideScreen()
  const replace = !isWide
  const originState: OriginState = { from: pathname, pushed: isWide }

  return {
    navigate: (to: string) => navigate(to, { replace }),
    /** Opens a full-screen page that returns here. */
    openPage: (to: string) => navigate(to, { replace, state: originState }),
    originState,
    replace,
  }
}

/** Leaves a full-screen page: back in history when its origin is right behind it, which restores that screen's scroll, else to `fallback`. */
export function useLeavePage() {
  const navigate = useNavigate()
  const { state } = useLocation()
  const isPushed = (state as Partial<OriginState> | null)?.pushed === true
  const isGoingBackRef = useRef(false)

  useEffect(() => {
    const settle = () => {
      isGoingBackRef.current = false
    }

    window.addEventListener("popstate", settle)

    return () => window.removeEventListener("popstate", settle)
  }, [])

  return useCallback(
    (fallback: string) => {
      if (!isPushed) {
        navigate(fallback, { replace: true })
        return
      }

      // Going back is asynchronous, so a double click would otherwise go back twice.
      if (!isGoingBackRef.current) {
        isGoingBackRef.current = true
        navigate(-1)
      }
    },
    [isPushed, navigate],
  )
}
