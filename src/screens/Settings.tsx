import { plural } from '../domain/format'
import { useState } from 'react'
import { useStore } from '../App'
import { metrics } from '../domain/events'
import { beforeImport, blankProfile, dropBeforeImport, keepBeforeImport, readImport, type Saved } from '../domain/store'
import { fmtVN } from '../domain/dates'
import { backupFileName, lastBackupAt, markBackedUp } from '../domain/backup'
import { Top, download, useToast } from '../ui/parts'

export function Settings() {
  const { loans, offers, profile, events, replaceAll, withUndo, resetSamples, track } = useStore()
  const [toast, say] = useToast()
  const [sure, setSure] = useState(false)
  const [importErr, setImportErr] = useState<string | null>(null)
  const [prev, setPrev] = useState(() => beforeImport())
  const [last, setLast] = useState(() => lastBackupAt())
  const hasSample = loans.some((l) => l.isSample) || offers.some((o) => o.isSample) || profile.isSample
  const empty = loans.length === 0 && offers.length === 0 && Object.values(profile).every((v) => v == null || typeof v !== 'number' || v === 6)
  const [now] = useState(() => new Date())
  const m = metrics(events, loans, now)
  const exportData = () => {
    const d: Saved = { version: 2, loans, offers, profile, events }
    try {
      download(backupFileName(), JSON.stringify(d, null, 2), 'application/json')
      markBackedUp()
      setLast(lastBackupAt())
      track('backup_saved', { via: 'settings' })
      say('Backup file created')
    } catch {
      say('This browser won’t download the file. Try another browser.')
    }
  }

  return (
    <>
      <Top where="Data" />
      <h1>Your data</h1>

      <div className="card">
        <b style={{ fontWeight: 900 }}>Where it is stored</b>
        <ul className="tips">
          <li>Loans, offers and your budget are kept in this browser’s storage on this device. Floaty has no accounts and no server that stores these numbers.</li>
          <li>Browser storage is not encrypted. Anyone who shares this device and browser can open Floaty and see it.</li>
          <li>If you clear browser data or use private browsing, the data is lost. Export a backup file to keep it or move it to another device.</li>
        </ul>
      </div>
      <div className="card">
        <b style={{ fontWeight: 900 }}>When AI reads your contract</b>
        <ul className="tips">
          <li>On this demo, the AI reads only Floaty’s sample contracts, sent through Floaty’s server to Google’s Gemini API (outside Vietnam). Real contract photos are refused.</li>
          <li>Floaty does not keep the image or log its contents. On the free tier, Google may use what is sent to improve its products, which is why real contracts aren’t accepted.</li>
          <li>Numbers the AI reads are only used after you check each field. Any number you correct is recorded in the loan’s edit history.</li>
        </ul>
      </div>

      <section className="sec">
        <h2>Backup</h2>
        <p className="hint">{last ? `Last backup on this device: ${fmtVN(last.slice(0, 10))}.` : 'No backup saved from this device yet.'}</p>
        <button className="btn sec" disabled={empty} onClick={exportData}>
          Export backup file
        </button>
        <label className="btn sec" style={{ cursor: 'pointer' }}>
          Import backup file
          <input
            className="sr"
            type="file"
            accept="application/json,.json"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (!f) return
              setImportErr(null)
              const r = readImport(await f.text())
              if (!r.ok) {
                setImportErr(
                  r.reason === 'format'
                    ? 'Floaty can’t read this file. Choose a .json file that Floaty exported. Hand-edited files or files from other apps usually can’t be imported. Your current data is unchanged.'
                    : `The file has numbers Floaty can’t use, so nothing was imported: ${r.problems.slice(0, 4).join('; ')}${r.problems.length > 4 ? '…' : ''}. Your current data is unchanged.`,
                )
                return
              }
              keepBeforeImport({ version: 2, loans, offers, profile, events })
              setPrev(beforeImport())
              replaceAll(r.data, `Imported ${plural(r.data.loans.length, 'loan')} and ${plural(r.data.offers.length, 'offer')}`)
            }}
          />
        </label>
        {importErr && <p className="err">{importErr}</p>}
        <p className="hint">Importing replaces all current data. Floaty keeps a copy of the old data so you can restore it if you import the wrong file.</p>
        {prev && (
          <div className="li" style={{ marginTop: 8 }}>
            <span style={{ flex: 1 }}>
              <b>Data from before the import on {fmtVN(prev.at.slice(0, 10))}</b>
              <p>{plural(prev.data.loans.length, 'loan')}, {plural(prev.data.offers.length, 'offer')}. Restoring replaces the current data.</p>
            </span>
            <button
              className="link"
              onClick={() => {
                replaceAll(prev.data, 'Restored the data from before the import')
                dropBeforeImport()
                setPrev(null)
              }}
            >
              Restore
            </button>
          </div>
        )}
      </section>

      <section className="sec">
        <h2>Delete data</h2>
        {hasSample && (
          <button
            className="btn sec"
            onClick={() =>
              withUndo('Deleted the sample data', (d) => ({
                ...d,
                loans: d.loans.filter((l) => !l.isSample),
                offers: d.offers.filter((o) => !o.isSample),
                profile: d.profile.isSample ? blankProfile() : d.profile,
              }))
            }
          >
            Delete sample data
          </button>
        )}
        {hasSample && (
          <button className="btn sec" onClick={resetSamples}>
            Reset the sample data
          </button>
        )}
        {!sure ? (
          <button className="btn sec" style={{ color: 'var(--tomato-d)' }} disabled={empty && events.length === 0} onClick={() => setSure(true)}>
            Delete all data on this device
          </button>
        ) : (
          <div className="warn-box">
            <b>Delete {plural(loans.length, 'loan')}, {plural(offers.length, 'offer')}, your budget and usage stats?</b>
            <p>You have 8 seconds to undo. After that it can’t be recovered unless you have a backup file.</p>
            <div className="acts">
              <button
                className="chip on"
                onClick={() => {
                  replaceAll(null, 'Deleted all data')
                  setPrev(null)
                  setSure(false)
                }}
              >
                Delete all
              </button>
              <button className="chip" onClick={() => setSure(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}
        <p className="hint">To delete one loan, open it and scroll to the bottom.</p>
      </section>

      <InstallHelp />

      <p className="hint">
        <a href="#/ve-floaty">What Floaty does, what it doesn’t, and how it calculates</a>
        <br />
        <a href="#/dieu-khoan">Terms and contact</a>
      </p>

      <section className="sec">
        <h2>Usage stats</h2>
        <p className="hint" style={{ marginTop: 0 }}>
          Floaty counts a few actions to learn whether it helps you. They stay on this device, are never sent anywhere, and contain no amounts or contract text.
        </p>
        <table className="ctable" style={{ marginTop: 10 }}>
          <tbody>
            <tr><td>Entered the 3 minimum fields (real loans)</td><td>{m.setupMin}/{m.loans}</td></tr>
            <tr><td>Checked every term</td><td>{m.setupFull}/{m.loans}</td></tr>
            <tr><td>From first open to first result</td><td>{m.ttfvMinutes == null ? '—' : `${m.ttfvMinutes} min`}</td></tr>
            <tr><td>Rate scenario views</td><td>{m.scenarioViews}</td></tr>
            <tr><td>Days Floaty was opened in the last 30</td><td>{m.activeDays30}</td></tr>
            <tr><td>Reminder downloads</td><td>{m.reminderDownloads}</td></tr>
            <tr><td>Fields AI suggested / fields you corrected</td><td>{m.aiProposed} / {m.aiCorrected}{m.aiCorrectionRate != null && ` (${Math.round(m.aiCorrectionRate * 100)}%)`}</td></tr>
            <tr><td>Loan tasks done this month</td><td>{m.valuableThisMonth}</td></tr>
          </tbody>
        </table>
        <button className="link" style={{ margin: '12px 4px' }} disabled={events.length === 0} onClick={() => withUndo('Deleted usage stats', (d) => ({ ...d, events: [] }))}>
          Delete usage stats
        </button>
      </section>

      <p className="note">
        Floaty is an estimating tool, not financial advice. It does not refer loans and takes no money from any bank. The sample loans and offers are built from
        2026 news reports, with sources.
      </p>
      {toast}
    </>
  )
}

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
let deferred: InstallEvent | null = null
if (typeof window !== 'undefined')
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e as InstallEvent
  })

function InstallHelp() {
  const [canPrompt, setCanPrompt] = useState(() => deferred != null)
  const installed = typeof window !== 'undefined' && window.matchMedia?.('(display-mode: standalone)').matches
  return (
    <section className="sec">
      <h2>Install Floaty on your phone</h2>
      {installed ? (
        <p className="hint" style={{ marginTop: 0 }}>You are using Floaty as an installed app.</p>
      ) : (
        <>
          {canPrompt && (
            <button
              className="btn sec"
              onClick={async () => {
                await deferred?.prompt()
                deferred = null
                setCanPrompt(false)
              }}
            >
              Install Floaty
            </button>
          )}
          <ul className="tips">
            <li>Android (Chrome): tap ⋮ at the top, then “Add to Home screen” or “Install app”.</li>
            <li>iPhone (Safari): tap Share, then “Add to Home Screen”.</li>
          </ul>
        </>
      )}
      <p className="hint">
        Once installed, Floaty opens even offline. Reading the sample contract with AI still needs a connection. Floaty sends no push notifications and does not connect to banks.
      </p>
      <p className="hint">
        On iPhone, Floaty on the Home Screen has its own storage, separate from Safari. If you entered loans in Safari, export a backup above and import it
        in the installed Floaty.
      </p>
    </section>
  )
}
