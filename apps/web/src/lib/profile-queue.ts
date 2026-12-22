import type { SessionUser, UpdateProfileRequest } from "@contracts/auth"

/** The profile edits made while the server could not be reached, merged into one `PATCH /api/me` body. */
export type PendingProfile = { patch: UpdateProfileRequest; userId: string }

export type ProfileQueueStorage = {
  clear: () => Promise<void>
  read: () => Promise<PendingProfile | null>
  write: (pending: PendingProfile) => Promise<void>
}

/** The server picks the target, stop time and first container, so a queued first turn-on would leave the card with nothing to show. */
export function needsServerAnswer(
  update: UpdateProfileRequest,
  user: SessionUser | null | undefined,
) {
  return update.waterEnabled === true && user?.waterTargetMl == null
}

/** The offline profile queue: later edits of a field replace earlier ones, so one patch holds everything waiting to sync. */
export class ProfileQueue {
  private listeners = new Set<() => void>()
  private pending: PendingProfile | null = null
  private storage: ProfileQueueStorage

  constructor(storage: ProfileQueueStorage) {
    this.storage = storage
  }

  /** Reads the stored patch; call once on app start. */
  async load() {
    this.pending = await this.storage.read()
    this.publish()
  }

  /** Stable between changes, as `useSyncExternalStore` requires. */
  getSnapshot = (): PendingProfile | null => this.pending

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)

    return () => {
      this.listeners.delete(listener)
    }
  }

  async queue(userId: string, update: UpdateProfileRequest) {
    const kept = this.pending?.userId === userId ? this.pending.patch : {}

    this.pending = { patch: { ...kept, ...update }, userId }
    this.publish()
    await this.storage.write(this.pending)
  }

  /** Drops `sent` once the server has it; a patch that grew in the meantime stays queued. */
  async settle(sent: PendingProfile) {
    if (this.pending === sent) {
      await this.clear()
    }
  }

  async clear() {
    this.pending = null
    this.publish()
    await this.storage.clear()
  }

  /** `user` with the waiting edits on top, so a refetch never shows the server's older values. */
  applyTo(user: SessionUser): SessionUser {
    return this.pending?.userId === user.id
      ? { ...user, ...this.pending.patch }
      : user
  }

  private publish() {
    for (const listener of this.listeners) {
      listener()
    }
  }
}
