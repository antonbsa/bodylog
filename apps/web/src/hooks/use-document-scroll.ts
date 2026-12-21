import { useLayoutEffect } from "react"

/** Makes a full-screen route scroll with the document (`html.reg-page`) while it is mounted, leaving the tab screens unaffected. */
export function useDocumentScroll() {
  // Not useEffect: its cleanup runs after the tab layout restores its scroll, which fails while the class is still there.
  useLayoutEffect(() => {
    document.documentElement.classList.add("reg-page")

    return () => document.documentElement.classList.remove("reg-page")
  }, [])
}
