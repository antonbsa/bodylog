const editing = new Set<string>()
const listeners = new Set<() => void>()

/** Forms with unsaved edits register here, so a new deploy never reloads the app under them. */
export function setUnsavedEdits(formId: string, hasEdits: boolean) {
  if (hasEdits === editing.has(formId)) {
    return
  }

  if (hasEdits) {
    editing.add(formId)
  } else {
    editing.delete(formId)
  }

  for (const listener of listeners) {
    listener()
  }
}

export const hasUnsavedEdits = () => editing.size > 0

export function subscribeToUnsavedEdits(listener: () => void) {
  listeners.add(listener)

  return () => {
    listeners.delete(listener)
  }
}

/**
 * Reloads once, as soon as nothing is busy: `request` is the new deploy's signal, `recheck` the cue that a busy flag may have cleared.
 * Waiting for a sync keeps the reload from replaying an entry the server already applied.
 */
export function createReloadGate(isBusy: () => boolean, reload: () => void) {
  let requested = false

  function recheck() {
    if (requested && !isBusy()) {
      requested = false
      reload()
    }
  }

  return {
    recheck,
    request() {
      requested = true
      recheck()
    },
  }
}
