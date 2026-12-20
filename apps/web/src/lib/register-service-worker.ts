/** Registers the worker that precaches the app shell and shows the daily reminder (ADR 0050, ADR 0063). */
export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return
  }

  navigator.serviceWorker.register("/service-worker.js").catch((error) => {
    console.warn("Service worker registration failed", error)
  })
}
