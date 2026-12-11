/** Registers the push-only worker so a device can receive the daily reminder (ADR 0050). */
export function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return
  }

  navigator.serviceWorker.register("/service-worker.js").catch((error) => {
    console.warn("Service worker registration failed", error)
  })
}
