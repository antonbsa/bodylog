import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router"
import { QueryClientProvider } from "@tanstack/react-query"

import { App } from "@/app"
import { createQueryClient } from "@/api/query-client"
import { LanguageProvider } from "@/components/language-provider"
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

const queryClient = createQueryClient()

const rootElement = document.getElementById("root")

if (!rootElement) {
  throw new Error("Root element not found")
}

createRoot(rootElement).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <BrowserRouter>
          <ToastProvider>
            <App />
          </ToastProvider>
        </BrowserRouter>
      </LanguageProvider>
    </QueryClientProvider>
  </StrictMode>,
)

// The dev server builds no worker.
if (!import.meta.env.DEV) {
  registerServiceWorker()
}
