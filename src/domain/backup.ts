import type { Loan } from './types'

/** Last time a backup file was exported on this device (ISO date-time). Kept outside floaty.v1 so a restore does not reset it. */
export const BACKUP_AT_KEY = 'floaty.backupAt'
/** Until when the user asked not to see the backup card (ISO date-time). */
export const BACKUP_SNOOZE_KEY = 'floaty.backupSnooze'
export const BACKUP_EVERY_DAYS = 30
export const BACKUP_SNOOZE_DAYS = 7

const DAY = 86_400_000

function read(key: string): string | null {
  try {
    const v = localStorage.getItem(key)
    return v && !Number.isNaN(Date.parse(v)) ? v : null
  } catch {
    return null
  }
}

function write(key: string, v: string) {
  try {
    localStorage.setItem(key, v)
  } catch {
    /* storage full or blocked: the card simply shows again */
  }
}

export const lastBackupAt = () => read(BACKUP_AT_KEY)
export const backupSnoozedUntil = () => read(BACKUP_SNOOZE_KEY)
export const markBackedUp = (now = new Date()) => write(BACKUP_AT_KEY, now.toISOString())
export const snoozeBackup = (now = new Date()) => write(BACKUP_SNOOZE_KEY, new Date(now.getTime() + BACKUP_SNOOZE_DAYS * DAY).toISOString())

/**
 * Show the backup card when the user has at least one loan of their own (not a sample) and has never
 * exported a backup, or the last one is 30 days old or more. "Not now" hides it for 7 days.
 */
export function needsBackup(loans: Pick<Loan, 'isSample'>[], last: string | null, snoozedUntil: string | null, now: Date): boolean {
  if (!loans.some((l) => !l.isSample)) return false
  if (snoozedUntil && Date.parse(snoozedUntil) > now.getTime()) return false
  if (!last) return true
  return now.getTime() - Date.parse(last) >= BACKUP_EVERY_DAYS * DAY
}

export const backupFileName = (now = new Date()) => `floaty-backup-${now.toISOString().slice(0, 10)}.json`
