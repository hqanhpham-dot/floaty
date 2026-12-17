import { useEffect } from 'react'
import { useStore } from '../App'
import { paidAssumption, paidStatus } from '../domain/forecast'
import { LEVEL_LABEL, loanHealth, type Level } from '../domain/health'
import type { Loan } from '../domain/types'
import { LevelPill, Top } from '../ui/parts'

export function HealthScreen({ loan }: { loan: Loan }) {
  const { loans, profile, today, track } = useStore()
  const ORDER: Record<Level, number> = { high: 0, watch: 1, unknown: 2, good: 3 }
  const cs = [...loanHealth(loan, loans, profile, today)].sort((a, b) => ORDER[a.level] - ORDER[b.level])
  const first = cs.filter((c) => c.level === 'high' || c.level === 'watch')
  const missing = cs.filter((c) => c.level === 'unknown')
  useEffect(() => {
    track('health_viewed', { loanId: loan.id })
  }, [track, loan.id])
  const counts = cs.reduce<Record<string, number>>((m, c) => ({ ...m, [c.level]: (m[c.level] ?? 0) + 1 }), {})

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Loan health check</h1>
      <p className="lead">
        Five things worth watching, each with a number behind it. Floaty doesn't score your loan or call it good or bad.
      </p>
      <p className="hint" style={{ marginBottom: 12 }}>
        {(['high', 'watch', 'good', 'unknown'] as const)
          .filter((l) => counts[l])
          .map((l) => `${counts[l]} ${LEVEL_LABEL[l].toLowerCase()}`)
          .join(' · ')}
      </p>
      <div className="status-strip" role="status">
        {first.length > 0 ? (
          <p style={{ margin: 0 }}>
            <b>Nên xem trước:</b> {first.map((c) => c.title.toLowerCase()).join(', ')}. Các mục được xếp từ cần chú ý nhất xuống.
          </p>
        ) : (
          <p style={{ margin: 0 }}>
            <b>Chưa có mục nào cần chú ý</b> theo các mốc Floaty đặt.
            <b>Look at first:</b> {first.map((c) => `“${c.title}”`).join(', ')}. Items are sorted from most to least urgent.
          </p>
        ) : (
          <p style={{ margin: 0 }}>
            <b>Nothing needs attention</b> by Floaty's marks.
          </p>
        )}
        {missing.length > 0 && (
          <p className="hint" style={{ margin: '6px 0 0' }}>
            Thiếu số để đánh giá: {missing.map((c) => c.title.toLowerCase()).join(', ')}.
            Not enough data for: {missing.map((c) => c.title.toLowerCase()).join(', ')}.
          </p>
        )}
        <p className="hint" style={{ margin: '6px 0 0' }}>
          {paidAssumption(paidStatus(loan, today))}
        </p>
      </div>
      {cs.map((c) => (
        <section key={c.key} className="card" aria-labelledby={`h-${c.key}`}>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
            <h2 id={`h-${c.key}`} style={{ margin: 0, fontSize: 18 }}>
              {c.title}
            </h2>
            <LevelPill level={c.level}>{LEVEL_LABEL[c.level]}</LevelPill>
          </div>
          <p className="h-lbl">Hiện tại</p>
          <p style={{ margin: '2px 0 0', fontSize: 15 }}>{c.reason}</p>
          <p className="h-lbl">Vì sao quan trọng</p>
          <p className="hint" style={{ margin: '2px 0 0' }}>
            {c.why}
          </p>
          {(c.key === 'afford' || c.key === 'cash') && <p className="hint">Tính chung cho cả nhà, gồm mọi khoản vay bạn đã nhập.</p>}
          <p className="h-lbl">Now</p>
          <p style={{ margin: '2px 0 0', fontSize: 15 }}>{c.reason}</p>
          <p className="h-lbl">Why it matters</p>
          <p className="hint" style={{ margin: '2px 0 0' }}>
            {c.why}
          </p>
          {(c.key === 'afford' || c.key === 'cash') && <p className="hint">Calculated for the whole household, across all loans you entered.</p>}
          <details style={{ marginTop: 8 }}>
            <summary className="hint" style={{ cursor: 'pointer', fontWeight: 800 }}>
              How Floaty calculates
            </summary>
            <p className="hint">{c.basis}</p>
          </details>
          {c.actions.length > 0 && <p className="h-lbl">Việc có thể làm</p>}
          {c.actions.length > 0 && <p className="h-lbl">What you can do</p>}
          {c.actions.length > 0 && (
            <div className="acts" style={{ marginTop: 4 }}>
              {c.actions.map((a) => (
                <a key={a.href + a.label} className="chip" href={a.href}>
                  {a.label}
                </a>
              ))}
            </div>
          )}
        </section>
      ))}
      <p className="note">
        Đây là chỉ số tham khảo Floaty tự tính từ số bạn nhập, không phải đánh giá tín dụng của ngân hàng hay CIC. Các mốc trong “Cách
        tính” chỉ để nhắc bạn để ý, không phải quy định hay lời khuyên tài chính.
        These are reference indicators Floaty calculates from your numbers, not a credit assessment by a bank or the credit bureau (CIC). The marks under “How Floaty calculates” are reminders, not regulations or financial advice.
      </p>
    </>
  )
}
