import { useLayoutEffect, useRef } from "react"
import { useLocation, useNavigationType } from "react-router"

import { useIsWideScreen } from "@/hooks/use-is-wide-screen"

const SETTINGS_PATH = "/settings"

// Module state, since the tab layout unmounts while `/meta` or `/entry` is open.
let settingsScrollTop = 0
const scrollTopByEntry = new Map<string, number>()

/**
 * Scroll of the element every tab screen shares: a screen opens at the top, except Settings,
 * which returns to where it was until another tab is visited. On wide screens, going back or forward in browser history
 * also restores the position of the entry it lands on.
 */
export function useTabScroll() {
  const { key, pathname } = useLocation()
  const isHistoryMove = useNavigationType() === "POP"
  const isWide = useIsWideScreen()
  const ref = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const isSettings = pathname === SETTINGS_PATH

    if (!isSettings && !pathname.startsWith(`${SETTINGS_PATH}/`)) {
      settingsScrollTop = 0
    }

    const entryScrollTop =
      isWide && isHistoryMove ? scrollTopByEntry.get(key) : undefined

    ref.current?.scrollTo(
      0,
      entryScrollTop ?? (isSettings ? settingsScrollTop : 0),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only a change of screen moves the scroll, not a resize or a new query string
  }, [pathname])

  // Recorded while scrolling: by the time an effect cleanup runs, the next screen's height has already clamped the position.
  function onScroll() {
    if (!ref.current) {
      return
    }

    scrollTopByEntry.set(key, ref.current.scrollTop)

    if (pathname === SETTINGS_PATH) {
      settingsScrollTop = ref.current.scrollTop
    }
  }

  function scrollToTop() {
    const isReduced = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches

    ref.current?.scrollTo({ behavior: isReduced ? "auto" : "smooth", top: 0 })
  }

  return { scrollProps: { onScroll, ref }, scrollToTop }
}
