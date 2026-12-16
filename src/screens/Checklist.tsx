import { plural } from '../domain/format'
import { useStore } from '../App'
import { fmtStamp } from '../domain/dates'
import { clauses, GROUP_LABEL, type Clause, type ClauseGroup } from '../domain/contract'
import { STATUS_LABEL } from '../domain/fields'
import type { Loan } from '../domain/types'
import { LevelPill, Top, useToast } from '../ui/parts'

const STEP_OF: Record<string, number> = {
  method: 0,
  promo: 1,
  baseRate: 2,
  margin: 2,
  resetEveryMonths: 2,
  floorRate: 2,
  prepayFees: 3,
  otherCloseFees: 3,
  insurance: 4,
}

const SRC: Record<string, string> = { contract: 'from the contract', bank: 'from the bank', self: 'entered by you' }
const GROUP_LV: Record<ClauseGroup, 'good' | 'watch' | 'unknown' | 'info'> = { key: 'info', watch: 'watch', unclear: 'unknown', missing: 'unknown' }

function ClauseRow({ c, loanId, sample, checkedAt }: { c: Clause; loanId: string; sample?: boolean; checkedAt?: string | null }) {
  return (
    <details className="li clause">
      <summary>
        <span style={{ flex: 1 }}>
          <b>{c.label}</b>
          <p>
            {c.value ?? (c.group === 'missing' ? STATUS_LABEL.empty : STATUS_LABEL.not_in_contract)}
            {c.source ? ` · ${sample ? 'sample figure' : SRC[c.source]}` : ''}
          </p>
        </span>
        <span className="chev" aria-hidden="true">⌄</span>
      </summary>
      <div className="clause-body">
        {c.quote && (
          <div className="quote">
            <b>The contract says:</b> “{c.quote}”
          </div>
        )}
        {checkedAt && <p className="hint ai-at">AI read this. You confirmed it on {checkedAt}.</p>}
        <p>
          <b>What it means:</b> {c.explain}
        </p>
        {c.impact && (
          <p>
            <b>How it affects you:</b> {c.impact}
          </p>
        )}
        <p className="q">
          <b>Ask your bank:</b> “{c.question}”
        </p>
        <a className="go" href={`#/vay/${loanId}/nhap/${STEP_OF[c.key] ?? 0}`}>
          {c.group === 'missing' ? 'Enter this' : c.group === 'unclear' ? 'Check' : 'Edit'} →
        </a>
      </div>
    </details>
  )
}

export function Checklist({ loan }: { loan: Loan }) {
  const { track } = useStore()
  const [toast, say] = useToast()
  const cs = clauses(loan)
  const ask = cs.filter((c) => c.group === 'unclear' || c.group === 'missing')
  const groups: ClauseGroup[] = ['unclear', 'missing', 'watch', 'key']
  const copy = async () => {
    const text = `Questions about my loan:\n${ask.map((c, i) => `${i + 1}. ${c.question}`).join('\n')}`
    try {
      await navigator.clipboard.writeText(text)
      track('questions_copied', { loanId: loan.id, n: ask.length })
      say('Questions copied')
    } catch {
      say('Your browser blocked copying. Select the questions to copy them.')
    }
  }
  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Contract check</h1>
      <p className="lead">
        {cs.length - ask.length}/{cs.length} terms are clear.{' '}
        {ask.length ? 'Ask your bank about anything unclear before you sign or before the promo ends.' : 'You have all the key numbers.'} Tap a row to see
        what it means and what to ask.
      </p>
      {groups.map((g) => {
        const items = cs.filter((c) => c.group === g)
        if (!items.length) return null
        return (
          <section key={g} className="sec" style={{ marginTop: 18 }}>
            <div className="sec-h">
              <h2>{GROUP_LABEL[g].title}</h2>
              <LevelPill level={GROUP_LV[g]}>{items.length}</LevelPill>
            </div>
            <p className="hint" style={{ margin: '-4px 2px 10px' }}>{GROUP_LABEL[g].sub}</p>
            <div className="list">
              {items.map((c) => (
                <ClauseRow key={c.key} c={c} loanId={loan.id} sample={loan.isSample} checkedAt={loan.fields[c.key] === 'confirmed' ? fmtStamp(loan.ai[c.key]?.confirmedAt) : null} />
              ))}
            </div>
          </section>
        )
      })}
      {ask.length > 0 && (
        <button className="btn" onClick={copy}>
          Copy {plural(ask.length, 'question')} for your bank
        </button>
      )}
      <p className="note">
        Circular 39/2016/TT-NHNN requires the contract to state how the rate is set and when it is adjusted, and every fee and its amount. Floaty only
        explains terms and suggests questions; it does not judge whether any term is lawful. For legal advice, ask a lawyer or your bank.
      </p>
      {toast}
    </>
  )
}
