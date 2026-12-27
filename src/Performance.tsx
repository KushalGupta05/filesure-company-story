import { useState } from 'react'
import type { Period, Story } from './data/story'
import { CRORE, LAKH, digits, fy, displayAmount, negative } from './data/format'
import { type Inspect, yearEvidence } from './Evidence'
import { Icon } from './Icons'

type Props = { story: Story; inspect: Inspect }
type Field = 'revenue' | 'profit'

// Pick a readable interval and keep the zero baseline on both plots.
function scale(values: number[]) {
  const max = Math.max(0, ...values)
  const min = Math.min(0, ...values)
  const unit = Math.max(max, -min) >= 10 * CRORE ? CRORE : Math.max(max, -min) >= LAKH ? LAKH : 1
  const rough = (max - min || 3) / (min < 0 ? 4 : 3) / unit
  const power = Math.pow(10, Math.floor(Math.log10(rough)))
  const step = ([1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((s) => s * power >= rough) ?? 10) * power
  const top = Math.ceil((max || (min === 0 ? 3 : 0)) / unit / step)
  const bottom = Math.floor(min / unit / step - (min < 0 ? 0.2 : 0))
  const y = (v: number) => ((top - v / step) * 100) / (top - bottom)
  const ticks = Array.from({ length: top - bottom + 1 }, (_, i) => (top - i) * step)
  return { unit, y, ticks, label: unit === CRORE ? '₹ crore' : unit === LAKH ? '₹ lakh' : '₹' }
}

function compactNumber(value: number) {
  if (Math.abs(value) >= 100000) return digits(value / LAKH, 0, 1) + 'L'
  if (Math.abs(value) >= 1000) return digits(value / 1000, 0, 1) + 'k'
  return digits(value, 0, 3)
}

type Highlight = { year: number; field: Field }

function YearTooltip({ period, index, count }: { period: Period; index: number; count: number }) {
  const a = period.account
  const right = index < count / 2
  const edge = ((right ? index + 1 : index) * 100) / count
  const x = right ? `${edge}% + 6px` : `${edge}% - var(--tip-width) - 6px`
  return (
    <span
      className="year-tooltip"
      style={{ left: `clamp(0px, ${x}, 100% - var(--tip-width))` }}
      role="tooltip"
    >
      <b>
        {fy(period.year)}
        {period.check && ' · Check unit'}
        {a?.revised && ' · Revised'}
      </b>
      {a ? (
        <>
          <span>
            Revenue <strong>{displayAmount(a.revenue)}</strong>
          </span>
          <span>
            Profit{' '}
            <strong className={negative(a.profit) ? 'negative' : ''}>{displayAmount(a.profit)}</strong>
          </span>
        </>
      ) : (
        <span>{period.conflict ? 'Conflicting accounts' : 'Accounts unavailable'}</span>
      )}
    </span>
  )
}

function Plot({
  periods,
  field,
  select,
  focused,
  focus,
}: {
  periods: Period[]
  field: Field
  select: (p: Period) => void
  focused?: Highlight
  focus: (point?: Highlight) => void
}) {
  const { unit, ticks, y, label } = scale(periods.flatMap((p) => p.account?.[field] ?? []))
  const hoverIndex = focused?.field === field ? periods.findIndex((p) => p.year === focused.year) : -1
  const title = field === 'revenue' ? 'Revenue' : 'Profit'
  return (
    <div className="plot">
      <h3>
        {title} <span>({label})</span>
      </h3>
      <div className="grid">
        {ticks.map((t) => (
          <div
            key={t}
            aria-hidden="true"
            className={`grid-line ${t === 0 ? 'zero' : ''}`}
            style={{ top: y(t) + '%' }}
          >
            <span>{compactNumber(t)}</span>
          </div>
        ))}
        {hoverIndex >= 0 && (
          <YearTooltip period={periods[hoverIndex]} index={hoverIndex} count={periods.length} />
        )}
        {periods.map((p) => {
          const raw = p.account?.[field]
          const n = raw == null ? 0 : raw / unit
          const neg = n < 0
          const height = Math.abs(y(n) - y(0))
          const caption = p.account
            ? `Revenue ${displayAmount(p.account.revenue)} · Profit ${displayAmount(p.account.profit)}`
            : p.conflict
              ? 'Conflicting accounts'
              : 'Accounts unavailable'
          const active = focused?.year === p.year
          const highlight = () => focus({ year: p.year, field })
          return (
            <button
              key={p.year}
              className={`slot ${active ? 'active' : ''} ${raw == null ? 'missing' : ''} ${p.check ? 'verify' : ''}`}
              aria-label={`${fy(p.year)} · ${title} · ${caption}${p.check ? ' · Check unit' : ''}${p.account?.revised ? ' · Revised' : ''}. View details`}
              onClick={() => {
                focus()
                select(p)
              }}
              onPointerEnter={(e) => {
                if (e.pointerType === 'mouse') highlight()
              }}
              onPointerLeave={() => focus()}
              onFocus={(e) => {
                if (e.currentTarget.matches(':focus-visible')) highlight()
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') focus()
              }}
              onBlur={() => focus()}
            >
              {raw == null ? (
                <span className="no-bar">
                  <span>{p.conflict ? 'Check' : 'No data'}</span>
                </span>
              ) : (
                <>
                  {p.check && <span className="check-line" />}
                  <span
                    className={`bar ${neg ? 'loss' : ''}`}
                    style={{ top: Math.min(y(n), y(0)) + '%', height: height + '%' }}
                  />
                  {p.check && <span className="check-dot" style={{ top: y(n) + '%' }} />}
                  <span
                    className={`value ${neg ? 'negative' : ''}`}
                    style={neg ? { top: y(n) + '%' } : { bottom: 100 - y(n) + '%' }}
                  >
                    {Math.abs(n) > 0 && Math.abs(n) < 0.01
                      ? n > 0
                        ? '<0.01'
                        : '>−0.01'
                      : Math.abs(n) >= 10000
                        ? compactNumber(n)
                        : digits(n)}
                  </span>
                </>
              )}
              {field === 'profit' && (
                <span className="x-tick">
                  <span className="wide-label">{fy(p.year).slice(3)}</span>
                  <span className="short-label">’{String(p.year + 1).slice(-2)}</span>
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}

function AccountTable({ periods, select }: { periods: Period[]; select: (p: Period) => void }) {
  return (
    <table className="accounts">
      <thead>
        <tr>
          <th>Year</th>
          <th>Revenue</th>
          <th>Profit</th>
        </tr>
      </thead>
      <tbody>
        {periods.map((p) => {
          const a = p.account
          return (
            <tr key={p.year}>
              <th>
                <button onClick={() => select(p)}>
                  {fy(p.year)}
                  {p.check && <span className="tag amber">Check unit</span>}
                  {a?.revised && <span className="tag">Revised</span>}
                </button>
              </th>
              {a ? (
                (['revenue', 'profit'] as const).map((k) => (
                  <td key={k}>
                    <button
                      className={a[k] == null ? 'not-reported' : negative(a[k]) ? 'negative' : ''}
                      onClick={() => select(p)}
                      aria-label={`${fy(p.year)} ${k} ${displayAmount(a[k])}`}
                    >
                      {displayAmount(a[k])}
                    </button>
                  </td>
                ))
              ) : (
                <td colSpan={2}>{p.conflict ? 'Conflicting accounts' : 'Accounts unavailable'}</td>
              )}
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}

export function Performance({ story, inspect }: Props) {
  const [chart, setChart] = useState(true)
  const [focused, setFocused] = useState<Highlight>()
  const [page, setPage] = useState(0)
  const end = story.periods.length - page * 9
  const start = Math.max(0, end - 9)
  const periods = story.periods.slice(start, end)
  const select = (p: Period) => inspect(yearEvidence(p, story))
  return (
    <section className="performance panel" aria-label="Financial performance">
      <div className="section-top">
        <h2>Financial performance</h2>
        <div className="switch" role="group" aria-label="Performance view">
          <button aria-pressed={chart} onClick={() => setChart(true)}>
            <Icon name="chart" />
            Chart
          </button>
          <button aria-pressed={!chart} onClick={() => setChart(false)}>
            <Icon name="table" />
            Table
          </button>
        </div>
      </div>
      {story.periods.length > 9 && (
        <div className="paging">
          <button disabled={!start} aria-label="Earlier years" onClick={() => setPage(page + 1)}>
            <Icon name="left" />
          </button>
          {fy(periods[0].year)} to {fy(periods[periods.length - 1].year)}
          <button
            disabled={end === story.periods.length}
            aria-label="Later years"
            onClick={() => setPage(page - 1)}
          >
            <Icon name="right" />
          </button>
        </div>
      )}
      {chart ? (
        <div className="charts">
          {(['revenue', 'profit'] as const).map((field) => (
            <Plot key={field} {...{ periods, field, select, focused, focus: setFocused }} />
          ))}
          <span className="mobile-axis">Year ending in March · Tap a bar for filings</span>
        </div>
      ) : (
        <AccountTable periods={periods} select={select} />
      )}
      {periods
        .filter((p) => p.check)
        .map((p) => (
          <button className="annotation" key={p.year} onClick={() => select(p)}>
            <Icon name="alert" size={17} />
            <span>
              <b>{fy(p.year)} · Check unit</b> Revenue was filed in {p.account?.unit} and differs
              sharply from nearby years.
            </span>
            <Icon name="right" />
          </button>
        ))}
    </section>
  )
}
