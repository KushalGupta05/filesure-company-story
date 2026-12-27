import { expect, test } from 'vitest'
import { filingEvidence, marginEvidence, questionEvidence, yearEvidence } from './evidence'
import { buildStory } from './story'
import tied from '../test-data/tied-revisions.json?raw'
import registrationOnly from '../test-data/registration-only.json?raw'

const story = (...filings: unknown[]) =>
  buildStory(JSON.stringify({ company: 'Evidence test', filings }))
const [original, a, b] = JSON.parse(tied).filings
const [previous, flagged, next, registration] = JSON.parse(registrationOnly).filings
const repayment = { ...registration, id: 'repayment', form: 'Loan repaid', filed: '2023-02-21' }

test('a partial list, the question and the complete index cannot choose a winner for tied revisions', () => {
  const s = buildStory(tied)
  const details = [
    filingEvidence(s, s.records.slice(0, 2), 'Partial'),
    filingEvidence(s, s.records, 'All'),
    questionEvidence(s.questions[0], s),
    yearEvidence(s.periods[0], s),
  ]
  for (const item of details) {
    expect(item.revisions ?? []).toHaveLength(0)
    expect(item.explanation).toContain('15 Dec 2022')
    expect(item.explanation).toMatch(/withheld/i)
  }
})

test('a unique final revision is the same source in annual, margin and index evidence', () => {
  const s = story(original, a, b, { ...b, id: 'final', filed: '2023-01-03' })
  for (const item of [
    yearEvidence(s.periods[0], s),
    marginEvidence(s),
    filingEvidence(s, s.records, 'Index'),
  ]) {
    expect(item.revisions).toHaveLength(1)
    expect(item.revisions?.[0].original.id).toBe('original')
    expect(item.revisions?.[0].revised).toBe(s.latest)
    expect(item.revisions?.[0].revised.id).toBe('final')
  }
  const revisedOnly = story(a, { ...b, filed: '2023-01-03' })
  expect(revisedOnly.latest?.id).toBe('revision-B')
  expect(revisedOnly.periods[0].revision).toBeUndefined()
})

test('a unit question and a real loan warning coexist, each with its own evidence', () => {
  const s = story(previous, flagged, next, registration, repayment)
  expect(s.questions.map((q) => q.kind)).toEqual(['unit', 'loan'])
  const [before, during, after] = s.periods.map((p) => yearEvidence(p, s))
  expect(before.explanation).toContain('different loans')
  expect(before.explanation).not.toContain('Check the units')
  expect(before.records.map((f) => f.id)).toContain('registration')
  expect(during.explanation).toContain('Check the units')
  expect(during.explanation).toContain('different loans')
  expect(new Set(during.records.map((f) => f.id)).size).toBe(5)
  expect(during.records).toHaveLength(5)
  expect(after.explanation).not.toMatch(/repaid|repayment/i)
  expect(questionEvidence(s.questions[1], s).records.map((f) => f.id)).toEqual([
    'repayment',
    'registration',
  ])
})

test('a different lender, amount, same-day or later repayment cannot trigger the timing warning', () => {
  for (const change of [
    { lender: 'Other Bank' },
    { amount_inr: 2 },
    { filed: registration.filed },
    { filed: '2024-03-20' },
  ]) {
    const s = story(previous, flagged, next, registration, { ...repayment, ...change })
    expect(s.questions.map((q) => q.kind)).toEqual(['unit'])
    expect(yearEvidence(s.periods[1], s).explanation).not.toMatch(/repayment|repaid/i)
  }
})

test('an unrelated registration next to a flagged year does not inherit the unit evidence', () => {
  const s = story(previous, flagged, next, { ...registration, filed: '2023-01-01' })
  const details = yearEvidence(s.periods[0], s)
  expect(details.explanation).not.toMatch(/units|repayment|repaid/i)
  expect(details.records.map((f) => f.id).sort()).toEqual(['previous', 'registration'])
})
