import { describe, expect, it } from 'vitest'
import { needsBackup } from './backup'

const now = new Date('2026-12-16T08:00:00Z')
const real = [{ isSample: false }]
const sample = [{ isSample: true }]

describe('backup reminder', () => {
  it('stays hidden with no loans or only sample loans', () => {
    expect(needsBackup([], null, null, now)).toBe(false)
    expect(needsBackup(sample, null, null, now)).toBe(false)
  })
  it('shows after the first real loan when there was never a backup', () => {
    expect(needsBackup(real, null, null, now)).toBe(true)
  })
  it('hides for 30 days after a backup, then shows again', () => {
    expect(needsBackup(real, '2026-11-17T09:00:00Z', null, now)).toBe(false)
    expect(needsBackup(real, '2026-11-16T08:00:00Z', null, now)).toBe(true)
  })
  it('"Not now" hides it until the snooze ends', () => {
    expect(needsBackup(real, null, '2026-12-20T00:00:00Z', now)).toBe(false)
    expect(needsBackup(real, null, '2026-12-16T07:59:00Z', now)).toBe(true)
  })
})
