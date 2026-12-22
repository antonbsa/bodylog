import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router"
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client"

import { App } from "@/app"
import { outbox } from "@/api/outbox-store"
import { persistOptions } from "@/api/persist"
import { createQueryClient } from "@/api/query-client"
import { queryKeys } from "@/api/query-keys"
import { waterQueue } from "@/api/water-queue-store"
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

// Ask the browser to keep this origin's storage; iOS grants it by heuristics such as being opened as a Home Screen app (ADR 0063).
navigator.storage?.persist?.()

const rootElement = document.getElementById("root")

if (!rootElement) {
  throw new Error("Root element not found")
}

createRoot(rootElement).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      onSuccess={() =>
        // The session query never goes stale on its own, so the restored user is confirmed once per open.
        queryClient.invalidateQueries({ queryKey: queryKeys.sessionUser })
      }
      persistOptions={persistOptions}
    >
      <LanguageProvider>
        <BrowserRouter>
          <ToastProvider>
            <App />
          </ToastProvider>
        </BrowserRouter>
      </LanguageProvider>
    </PersistQueryClientProvider>
  </StrictMode>,
)

// The dev server builds no worker.
if (!import.meta.env.DEV) {
  registerServiceWorker({
    isSyncing: () => outbox.isSyncing || waterQueue.isSyncing,
    subscribe: (listener) => {
      const unsubscribers = [outbox, waterQueue].map((queue) =>
        queue.subscribe(listener),
      )

      return () => unsubscribers.forEach((unsubscribe) => unsubscribe())
    },
  })
}
