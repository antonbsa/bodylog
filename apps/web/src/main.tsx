import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { Theme } from "@radix-ui/themes"

import { App } from "./App"
import { ToastProvider } from "./components/ToastProvider"
import { useResolvedTheme } from "./hooks/useResolvedTheme"
import { registerServiceWorker } from "./utils/register-service-worker"
import "@radix-ui/themes/styles.css"
import "@fontsource-variable/manrope"
import "./styles/fonts.css"
import "./styles/tokens.css"
import "./styles.css"
import "./styles/registration.css"
import "./styles/home.css"
import "./styles/history.css"
import "./styles/trends.css"
import "./styles/calendar.css"
import "./styles/settings.css"
import "./styles/privacy.css"
import "./styles/toast.css"
import "./styles/busy-label.css"
import "./styles/skeleton.css"

// iOS Safari ignores user-scalable=no for pinch, so cancel its gesture events.
for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
  document.addEventListener(type, (event) => event.preventDefault(), {
    passive: false,
  })
}

// Errors show at once (no retries), and resume refreshes go through useRefreshOnResume.
const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false, retry: false },
  },
})

const rootElement = document.getElementById("root")

if (!rootElement) {
  throw new Error("Root element not found")
}

// Radix Themes stays only for behavior and the not-yet-redone components; the
// project tokens own the colors (see ADR 0026). It follows the resolved theme.
function Root() {
  const appearance = useResolvedTheme()

  return (
    <Theme
      accentColor="gray"
      appearance={appearance}
      className="app-root"
      grayColor="slate"
      hasBackground={false}
      radius="small"
    >
      <QueryClientProvider client={queryClient}>
        <BrowserRouter>
          <ToastProvider>
            <App />
          </ToastProvider>
        </BrowserRouter>
      </QueryClientProvider>
    </Theme>
  )
}

createRoot(rootElement).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)

registerServiceWorker()
