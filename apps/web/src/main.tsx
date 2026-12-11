import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import { App } from "@/app"
import { ToastProvider } from "@/components/toast-provider"
import { registerServiceWorker } from "@/lib/register-service-worker"
import "@fontsource-variable/manrope"
import "@/styles/tokens.css"

// iOS Safari ignores user-scalable=no for pinch, so cancel its gesture events.
for (const type of ["gesturestart", "gesturechange", "gestureend"]) {
  document.addEventListener(type, (event) => event.preventDefault(), {
    passive: false,
  })
}

// Errors show at once (no retries), and resume refreshes go through useRefreshOnResume.
const queryClient = new QueryClient({
  defaultOptions: {
    // Writes fail at once offline and show their error, instead of pausing silently.
    mutations: { networkMode: "always" },
    queries: { refetchOnWindowFocus: false, retry: false },
  },
})

const rootElement = document.getElementById("root")

if (!rootElement) {
  throw new Error("Root element not found")
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ToastProvider>
          <App />
        </ToastProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)

registerServiceWorker()
