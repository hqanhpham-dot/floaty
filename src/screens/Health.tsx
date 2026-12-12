import { useEffect } from 'react'
import { useStore } from '../App'
import { LEVEL_LABEL, loanHealth } from '../domain/health'
import type { Loan } from '../domain/types'
import { LevelPill, Top } from '../ui/parts'

export function HealthScreen({ loan }: { loan: Loan }) {
  const { loans, profile, today, track } = useStore()
  const cs = loanHealth(loan, loans, profile, today)
  useEffect(() => {
    track('health_viewed', { loanId: loan.id })
  }, [track, loan.id])
  const counts = cs.reduce<Record<string, number>>((m, c) => ({ ...m, [c.level]: (m[c.level] ?? 0) + 1 }), {})

  return (
    <>
      <Top back={`#/vay/${loan.id}`} where={loan.name} />
      <h1>Sức khoẻ khoản vay</h1>
      <p className="lead">
        Năm điều nên để mắt tới, mỗi điều có con số đi kèm. Floaty không chấm điểm và không kết luận khoản vay tốt hay xấu.
      </p>
      <p className="hint" style={{ marginBottom: 12 }}>
        {(['high', 'watch', 'good', 'unknown'] as const)
          .filter((l) => counts[l])
          .map((l) => `${counts[l]} ${LEVEL_LABEL[l].toLowerCase()}`)
          .join(' · ')}
      </p>
      {cs.map((c) => (
        <section key={c.key} className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, alignItems: 'center' }}>
            <h2 style={{ margin: 0, fontSize: 18 }}>{c.title}</h2>
            <LevelPill level={c.level}>{LEVEL_LABEL[c.level]}</LevelPill>
          </div>
          <p className="h-lbl">Hiện tại</p>
          <p style={{ margin: '2px 0 0', fontSize: 15 }}>{c.reason}</p>
          <p className="h-lbl">Vì sao quan trọng</p>
          <p className="hint" style={{ margin: '2px 0 0' }}>
            {c.why}
          </p>
          {(c.key === 'afford' || c.key === 'cash') && <p className="hint">Tính chung cho cả nhà, gồm mọi khoản vay bạn đã nhập.</p>}
          <details style={{ marginTop: 8 }}>
            <summary className="hint" style={{ cursor: 'pointer', fontWeight: 800 }}>
              Floaty tính thế nào
            </summary>
            <p className="hint">{c.basis}</p>
          </details>
          {c.actions.length > 0 && <p className="h-lbl">Việc có thể làm</p>}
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
        Đây là chỉ số tham khảo Floaty tự tính từ số bạn nhập, không phải đánh giá tín dụng của ngân hàng hay CIC. Các mốc trong “Floaty tính thế nào” chỉ để nhắc bạn để ý, không phải quy định hay lời khuyên tài chính.
      </p>
    </>
  )
}
