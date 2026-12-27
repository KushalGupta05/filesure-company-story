import type { Filing, Source } from './records'
import type { Period, Question, Revision, Story } from './story'
import { exact, fy, percent } from './format'

export type Evidence = {
  title: string
  explanation?: string
  records: Filing[]
  sources?: Source[]
  contextStart?: Filing
  revisions?: Revision[]
}

// Use the decision made from the complete year, even for a filtered or paginated list.
export function filingEvidence(
  story: Story,
  records: Filing[],
  title: string,
  explanation = '',
): Evidence {
  const years = new Set(records.filter((f) => f.kind === 'accounts').map((f) => f.year))
  const revisions: Revision[] = []
  const notes = [explanation]
  for (const p of story.periods) {
    if (!years.has(p.year)) continue
    if (p.revision) revisions.push(p.revision)
    if (p.conflict) notes.push(`${fy(p.year)} · ${p.description}`)
  }
  return { title, explanation: notes.filter(Boolean).join(' '), records, revisions }
}

export function questionEvidence(q: Question, story: Story): Evidence {
  if (q.kind === 'loan' || q.kind === 'conflict')
    return { title: q.title, explanation: q.detail, records: q.records }
  return filingEvidence(story, q.records, q.title, q.detail)
}

export function yearEvidence(period: Period, story: Story): Evidence {
  const { account, year, comparison, records, change, questions } = period
  const primary = [...new Set([...period.accounts.slice().reverse(), ...records])]
  const context = new Set(questions.flatMap<Filing>((q) => q.records))
  if (comparison) context.add(comparison)
  for (const record of primary) context.delete(record)
  const notes = questions.filter((q) => q.kind !== 'conflict').map((q) => q.detail)
  if (comparison && account && change != null) {
    notes.push(
      `Revenue change from ${fy(comparison.year)} to ${fy(year)} = (${exact(account.revenue)} ÷ ${exact(comparison.revenue)} − 1) × 100 = ${percent(change)}.`,
    )
    if (year - comparison.year > 1)
      notes.push('This compares the two endpoints. The intervening figures need verification.')
  }
  if (!account && !period.conflict)
    notes.push(
      'No accounts for this year appear in the supplied file. The gap does not imply zero activity.',
    )

  const details = filingEvidence(story, primary, fy(year) + ' filings', notes.join(' '))
  const extra = [...context]
  return { ...details, records: [...primary, ...extra], contextStart: extra[0] }
}

export function marginEvidence(story: Story): Evidence {
  const { latest: a, margin } = story
  if (!a) return { title: 'Profit margin unavailable', records: [] }
  if (a.profit == null || margin == null)
    return filingEvidence(
      story,
      [a],
      'Profit margin unavailable',
      a.profit == null
        ? 'The filing does not give a profit figure, so the margin cannot be calculated.'
        : 'Margin requires positive revenue.',
    )
  return filingEvidence(
    story,
    [a],
    'Profit margin',
    `${fy(a.year)} · Calculated from profit divided by revenue. ${exact(a.profit)} ÷ ${exact(a.revenue)} × 100 = ${percent(margin)}. The filing does not specify the tax basis of profit.`,
  )
}
