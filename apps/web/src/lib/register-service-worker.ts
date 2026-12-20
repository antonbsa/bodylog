import {
  createReloadGate,
  hasUnsavedEdits,
  subscribeToUnsavedEdits,
} from "@/lib/deploy-reload"

type SyncState = {
  isSyncing: () => boolean
  subscribe: (listener: () => void) => () => void
}

/**
 * Registers the worker that precaches the app shell and shows the daily reminder (ADR 0050, ADR 0063).
 * When a new deploy's worker takes over, the app reloads itself once no form has unsaved edits and no sync is running.
 */
export function registerServiceWorker(sync: SyncState) {
  if (!("serviceWorker" in navigator)) {
    return
  }

  // The first install also takes control; only a swap of workers means a new deploy.
  const hadController = navigator.serviceWorker.controller !== null
  const gate = createReloadGate(
    () => hasUnsavedEdits() || sync.isSyncing(),
    () => window.location.reload(),
  )

  if (hadController) {
    navigator.serviceWorker.addEventListener("controllerchange", gate.request)
  }

  subscribeToUnsavedEdits(gate.recheck)
  sync.subscribe(gate.recheck)

  navigator.serviceWorker.register("/service-worker.js").catch((error) => {
    console.warn("Service worker registration failed", error)
  })
}
