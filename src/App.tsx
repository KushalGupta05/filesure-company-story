import { useState } from 'react'
import {
  type Evidence,
  type Inspect,
  EvidenceDialog,
  filingEvidence,
  questionEvidence,
  marginEvidence,
  yearEvidence,
} from './Evidence'
import { Brand, Icon } from './Icons'
import { Performance } from './Performance'
import { date, displayAmount, fy, isFlatRate, money, negative, percent, shortened } from './data/format'
import type { Story } from './data/story'

type Props = { story: Story; inspect: Inspect }

function Snapshot({ story, inspect }: Props) {
  const { latest, latestPeriod: period, growth, margin } = story
  if (!latest || !period)
    return (
      <section className="snapshot panel">
        <h2>At a glance</h2>
        <p>No financial figures can be shown. See the filings and yearly events below.</p>
      </section>
    )
  const show = () => inspect(yearEvidence(period, story))
  const metrics = [
    { label: 'Revenue', value: money(latest.revenue, true), action: show, loss: latest.revenue < 0 },
    {
      label: 'Profit',
      value: displayAmount(latest.profit),
      action: show,
      loss: negative(latest.profit),
    },
    {
      label: 'Margin',
      value: margin == null ? 'Unavailable' : percent(margin),
      action: () => inspect(marginEvidence(story)),
      loss: margin != null && margin < 0,
    },
  ]
  return (
    <section className="snapshot panel">
      <div className="section-top">
        <h2>At a glance</h2>
        <button className="fy" onClick={show}>
          {fy(latest.year)}
        </button>
      </div>
      <div className="metrics">
        {metrics.map((m) => (
          <button key={m.label} onClick={m.action}>
            <span>
              {m.label}
              {m.label === 'Margin' && <Icon name="info" size={13} />}
            </span>
            <strong className={m.value === 'Unavailable' ? 'not-reported' : m.loss ? 'negative' : ''}>
              {m.value}
            </strong>
          </button>
        ))}
      </div>
      {growth ? (
        <button className="summary-line" onClick={show}>
          <span>
            Revenue{' '}
            {isFlatRate(growth.rate) ? (
              'was flat'
            ) : (
              <>
                {growth.rate > 0 ? 'grew' : 'fell'}{' '}
                <b className={growth.rate < 0 ? 'negative' : 'positive'}>
                  {percent(Math.abs(growth.rate))}
                </b>
              </>
            )}{' '}
            since {fy(growth.base.year)}
            {growth.current.year - growth.base.year > 1 &&
              ` (${growth.current.year - growth.base.year} years)`}
            .
          </span>
        </button>
      ) : (
        <p className="summary-line">
          Latest accounts available · {fy(latest.year)}
          {period.check ? ' · Check unit' : ''}
        </p>
      )}
    </section>
  )
}

function Questions({ story, inspect }: Props) {
  const [limit, setLimit] = useState(2)
  const { questions } = story
  if (!questions.length) return null
  return (
    <section id="questions" className="questions panel">
      <h2>
        Questions to ask <span className="count">{questions.length}</span>
      </h2>
      {questions.slice(0, limit).map((q) => (
        <button
          key={q.title + q.records[0].id}
          className="question"
          onClick={() => inspect(questionEvidence(q, story))}
        >
          <span className="question-title">{q.title}</span>
          <span className="question-copy">{q.detail}</span>
          <span className="link">
            View filings <Icon name="arrow" size={15} />
          </span>
        </button>
      ))}
      {questions.length > 2 && (
        <button className="link" onClick={() => setLimit(limit >= questions.length ? 2 : limit + 5)}>
          {limit >= questions.length ? 'Show fewer' : 'More questions'}
        </button>
      )}
    </section>
  )
}

function Journey({ story, inspect }: Props) {
  const [descending, setDescending] = useState(false)
  const [limit, setLimit] = useState(12)
  const list = descending ? [...story.periods].reverse() : story.periods
  return (
    <section className="journey">
      <div className="section-top">
        <h2>Year by year</h2>
        <button
          className="outlined"
          onClick={() => {
            setDescending(!descending)
            setLimit(12)
          }}
        >
          <Icon name="sort" />
          {descending ? 'Newest first' : 'Oldest first'}
        </button>
      </div>
      <p className="guide">
        Accounts appear under the year they cover. Other events use the April–March year of filing when
        no year is given.
      </p>
      <ol>
        {list.slice(0, limit).map((p) => {
          const a = p.account
          const show = () => inspect(yearEvidence(p, story))
          const excluded = !p.records.length
          return (
            <li key={p.year} className={p.turn ? 'turning-point' : undefined}>
              <div className="year">{fy(p.year)}</div>
              <div className="chapter">
                <h3>
                  {p.headline}{' '}
                  {a?.revised && (
                    <button onClick={show} className="tag">
                      Revised
                    </button>
                  )}
                </h3>
                <p>
                  {p.description} {p.events.slice(0, 3).join(' ')}
                  {p.events.length > 3 && ` See the supporting filings for more events.`}
                </p>
              </div>
              {a ? (
                <div className="pair">
                  {(['revenue', 'profit'] as const).map((k) => (
                    <button key={k} onClick={show}>
                      <span>{k === 'revenue' ? 'Revenue' : 'Profit'}</span>
                      <strong
                        className={a[k] == null ? 'not-reported' : negative(a[k]) ? 'negative' : ''}
                      >
                        {displayAmount(a[k])}
                      </strong>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="pair unavailable">
                  {p.conflict ? 'Check accounts' : 'Accounts unavailable'}
                </div>
              )}
              {!excluded && (
                <button className="link evidence-link" onClick={show}>
                  View supporting filings <Icon name="arrow" size={15} />
                </button>
              )}
            </li>
          )
        })}
      </ol>
      {limit < list.length && (
        <button className="outlined more" onClick={() => setLimit(limit + 12)}>
          Show more years
        </button>
      )}
    </section>
  )
}

export function App({ story }: { story: Story }) {
  const [details, inspect] = useState<Evidence>()
  const [expandName, setExpandName] = useState(false)
  const { records, periods, name, issues, last, incorporated, note } = story
  const sample = /made up|fictional|sample data/i.test(note)
  const fileIndex = () =>
    inspect(
      filingEvidence(
        story,
        [...records].reverse(),
        `Company filings (${records.length})`,
        `Newest filings first. Figures retain the units reported in each source. Matching copies are counted once. ${note}`,
      ),
    )
  return (
    <>
      <header className="masthead">
        <div className="wrap">
          <Brand />
          <span className="product">Company Story</span>
          {sample && <span className="sample">Sample data</span>}
          {!!records.length && (
            <button className="outlined files" onClick={fileIndex}>
              <Icon name="files" size={17} />
              <span>
                <span className="file-verb">View filings</span>
                <span className="mobile-verb">Filings</span> ({records.length})
              </span>
            </button>
          )}
        </div>
      </header>
      <main className="wrap">
        <div className="identity">
          <h1>{expandName ? name : shortened(name, 110)}</h1>
          {name.length > 110 && (
            <button className="link" onClick={() => setExpandName(!expandName)}>
              {expandName ? 'Show less' : 'Show full name'}
            </button>
          )}
          {story.summary.length > 0 && (
            <p className="introduction">
              {story.summary.map((part, i) =>
                typeof part === 'string' ? (
                  part
                ) : (
                  <button
                    key={i}
                    onClick={() =>
                      inspect(
                        part.filing
                          ? { title: part.filing.form, records: [part.filing] }
                          : yearEvidence(part.period, story),
                      )
                    }
                  >
                    {part.text}
                  </button>
                ),
              )}
            </p>
          )}
          {last && (
            <div className="metadata">
              {incorporated && (
                <button onClick={() => inspect({ title: 'Incorporation', records: [incorporated] })}>
                  Incorporated {date(incorporated.filed)}
                </button>
              )}
              <button onClick={() => inspect(filingEvidence(story, [last], 'Latest filing'))}>
                Latest filing {date(last.filed)}
              </button>
              {sample && <span>Sample data</span>}
              {story.questions.length > 0 && (
                <a className="jump" href="#questions">
                  {story.questions.length} question{story.questions.length > 1 ? 's' : ''} to ask{' '}
                  <Icon name="arrow" size={14} />
                </a>
              )}
            </div>
          )}
        </div>
        {issues.length > 0 && (
          <button
            className="annotation issue"
            onClick={() =>
              inspect({
                title: 'Entries excluded from the story',
                records: [],
                sources: issues,
                explanation: [...new Set(issues.map((s) => s.reason))].join(' · '),
              })
            }
          >
            <Icon name="alert" />
            {issues.length} {issues.length === 1 ? 'entry' : 'entries'} excluded · Review records{' '}
            <Icon name="right" />
          </button>
        )}
        {periods.length ? (
          <>
            <div className="overview">
              <Performance {...{ story, inspect }} />
              <div className="aside">
                <Snapshot {...{ story, inspect }} />
                <Questions {...{ story, inspect }} />
              </div>
            </div>
            <Journey {...{ story, inspect }} />
          </>
        ) : (
          <section className="panel blank">
            <h2>{story.error ? 'Unable to read company records' : 'No usable filings yet'}</h2>
            <p>{story.error || 'The story will appear once valid filings are available.'}</p>
          </section>
        )}
        <footer>{note || 'Based on the supplied company filings.'}</footer>
      </main>
      {details && <EvidenceDialog details={details} dismiss={() => inspect(undefined)} />}
    </>
  )
}
