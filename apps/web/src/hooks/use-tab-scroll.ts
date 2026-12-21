import { useLayoutEffect, useRef } from "react"
import { useLocation } from "react-router"

const SETTINGS_PATH = "/settings"

// Module state, since the tab layout unmounts while `/meta` or `/entry` is open.
let settingsScrollTop = 0

/**
 * Scroll of the element every tab screen shares: a screen opens at the top, except Settings,
 * which returns to where it was until another tab is visited.
 */
export function useTabScroll() {
  const { pathname } = useLocation()
  const ref = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    const isSettings = pathname === SETTINGS_PATH

    if (!isSettings && !pathname.startsWith(`${SETTINGS_PATH}/`)) {
      settingsScrollTop = 0
    }

    ref.current?.scrollTo(0, isSettings ? settingsScrollTop : 0)
  }, [pathname])

  // Recorded while scrolling: by the time an effect cleanup runs, the next screen's height has already clamped the position.
  function onScroll() {
    if (pathname === SETTINGS_PATH && ref.current) {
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
