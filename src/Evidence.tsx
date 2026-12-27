import { useEffect, useRef, useState } from 'react'
import type { Filing, Source } from './data/records'
import type { Revision } from './data/story'
import type { Evidence } from './data/evidence'
import { date, digits, displayAmount, exact, fy, units } from './data/format'
import { Icon } from './Icons'

export {
  type Evidence,
  filingEvidence,
  questionEvidence,
  yearEvidence,
  marginEvidence,
} from './data/evidence'
export type Inspect = (details: Evidence) => void

function Raw({ source }: { source: Source }) {
  const [show, setShow] = useState(false)
  return (
    <details className="raw" onToggle={(e) => setShow(e.currentTarget.open)}>
      <summary>Original entry · Row {source.position}</summary>
      {show && <pre>{JSON.stringify(source.raw, null, 2)}</pre>}
    </details>
  )
}

function Values({ record: r }: { record: Filing }) {
  switch (r.kind) {
    case 'accounts': {
      const raw = r.sources[0].raw as { revenue: number; profit: number | null }
      return (
        <div className="converted">
          {(['revenue', 'profit'] as const).map((key) => (
            <div key={key}>
              <strong>
                {key === 'revenue' ? 'Revenue' : 'Profit'} · {displayAmount(r[key])}
              </strong>
              {r[key] != null && raw[key] != null ? (
                <div>
                  Filed in {r.unit} · {digits(raw[key], 0, 9)} × {digits(units[r.unit])} ={' '}
                  {exact(r[key])}
                </div>
              ) : (
                <div>This filing contains no profit figure.</div>
              )}
            </div>
          ))}
        </div>
      )
    }
    case 'shares':
      return (
        <p>
          {digits(r.shares)} shares · {exact(r.raised)} raised
        </p>
      )
    case 'annual':
      return <p>Shareholders · {digits(r.count)}</p>
    case 'director':
      return <p>{r.name}</p>
    case 'incorporation':
      return (
        <p>
          Capital · {exact(r.capital)}
          <br />
          {r.directors.join(', ')}
        </p>
      )
    case 'loan':
      return (
        <p>
          {r.lender} · {exact(r.amount)}
        </p>
      )
  }
}
function RecordView({ record: r }: { record: Filing }) {
  return (
    <article className="record">
      <h3>
        {r.form}
        {r.kind === 'accounts' && r.revised && <span className="tag">Revised</span>}
      </h3>
      <div className="file-meta">
        {r.id} · Filed {date(r.filed)}
      </div>
      <div className="file-meta">
        {r.inferred ? 'Placed by filing date' : 'Reported year'} · {fy(r.year)}
      </div>
      <Values record={r} />
      {r.sources.length > 1 && (
        <p>{r.sources.length} matching entries, counted once after date normalisation.</p>
      )}
      {r.sources.map((s) => (
        <Raw key={s.position} source={s} />
      ))}
    </article>
  )
}

function RevisionTable({ original, revised }: Revision) {
  return (
    <section className="revision">
      <h3>{fy(original.year)} · Revision history</h3>
      <table>
        <thead>
          <tr>
            <th>Accounts</th>
            <th>Original</th>
            <th>Revised</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <th>Filed</th>
            <td>{date(original.filed)}</td>
            <td>{date(revised.filed)}</td>
          </tr>
          <tr>
            <th>Revenue</th>
            <td>{exact(original.revenue)}</td>
            <td>{exact(revised.revenue)}</td>
          </tr>
          <tr>
            <th>Profit</th>
            <td>{original.profit == null ? 'Unavailable' : exact(original.profit)}</td>
            <td>{revised.profit == null ? 'Unavailable' : exact(revised.profit)}</td>
          </tr>
        </tbody>
      </table>
      <p>The story uses the figures from the later filing marked “Revised” for this year.</p>
    </section>
  )
}

export function EvidenceDialog({ details, dismiss }: { details: Evidence; dismiss: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [limit, setLimit] = useState(20)
  useEffect(() => {
    const dialog = ref.current!
    const previous = document.activeElement
    dialog.showModal()
    return () => {
      dialog.close()
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true })
    }
  }, [])
  const { records, sources, contextStart, revisions } = details
  const visible = records.slice(0, limit)
  return (
    <dialog
      ref={ref}
      aria-labelledby="evidence-title"
      onCancel={(e) => {
        e.preventDefault()
        dismiss()
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) dismiss()
      }}
    >
      <div className="dialog-body">
        <header>
          <h2 id="evidence-title">{details.title}</h2>
          <button className="close" aria-label="Close filing details" onClick={dismiss}>
            <Icon name="close" size={20} />
          </button>
        </header>
        <div className="dialog-scroll">
          {details.explanation && <p className="explanation">{details.explanation}</p>}
          {revisions?.map(
            (pair) =>
              visible.includes(pair.revised) && <RevisionTable key={pair.revised.id} {...pair} />,
          )}
          {visible.map((r) => (
            <div key={r.id}>
              {contextStart === r && <h3 className="context">Comparison filings</h3>}
              <RecordView record={r} />
            </div>
          ))}
          {sources?.slice(0, limit).map((s) => (
            <Raw key={s.position} source={s} />
          ))}
          {Math.max(records.length, sources?.length ?? 0) > limit && (
            <button className="outlined more" onClick={() => setLimit(limit + 20)}>
              Show more records
            </button>
          )}
        </div>
      </div>
    </dialog>
  )
}
