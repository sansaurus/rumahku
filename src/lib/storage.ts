/** Safe localStorage access (private mode / SSR tolerant). */
export const storage = {
  get(key: string): string | null {
    try {
      return window.localStorage.getItem(key)
    } catch {
      return null
    }
  },
  set(key: string, value: string) {
    try {
      window.localStorage.setItem(key, value)
    } catch {
      /* ignore */
    }
  },
  remove(key: string) {
    try {
      window.localStorage.removeItem(key)
    } catch {
      /* ignore */
    }
  },
}

export const STORAGE_KEYS = {
  activeHousehold: 'rumahku:active-household',
  sidebarCollapsed: 'rumahku:sidebar-collapsed',
  notificationsSeenAt: 'rumahku:notifications-seen-at',
  remindersSeen: 'rumahku:reminders-seen',
} as const
