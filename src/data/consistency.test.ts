import { expect, test } from 'vitest'
import { buildStory } from './story'
import tied from '../test-data/tied-revisions.json?raw'
import registrationOnly from '../test-data/registration-only.json?raw'

const story = (...filings: unknown[]) =>
  buildStory(JSON.stringify({ company: 'Consistency test', filings }))
const [original, a, b] = JSON.parse(tied).filings
const [previous, flagged, next, registration] = JSON.parse(registrationOnly).filings
const repayment = {
  ...registration,
  id: 'repayment',
  form: 'Loan repaid',
  filed: '2023-12-20',
  lender: 'SAMPLE BANK',
}

test('the latest date must be unique regardless of source order or date format', () => {
  for (const filings of [
    [original, a, b],
    [b, a, original],
    [a, b],
  ]) {
    const result = story(...filings)
    expect(result.latest).toBeUndefined()
    expect(result.margin).toBeUndefined()
    expect(result.growth).toBeUndefined()
    expect(result.periods[0].conflict).toBe(true)
    expect(result.questions[0].records).toHaveLength(filings.length)
  }
})

test('a later explicit revision can resolve an earlier tie, retaining all filings', () => {
  const result = story({ ...b, id: 'final', filed: '2023-01-03' }, original, a, b)
  expect(result.latest?.id).toBe('final')
  expect(result.periods[0].accounts).toHaveLength(4)
  expect(result.questions).toHaveLength(0)
})

test('timeline uses the same case-insensitive lender comparison as the loan question', () => {
  const s = story(registration, repayment)
  expect(s.questions).toHaveLength(1)
  expect(s.periods[0].events).toHaveLength(1)
  expect(s.periods[0].events[0]).toMatch(/different loan/i)
})

test('a partial incorporation year cannot be a growth baseline across a flagged year', () => {
  const s = story(previous, flagged, next, {
    form: 'Incorporation',
    id: 'new',
    filed: '2022-07-01',
    directors: [],
    capital_inr: 100000,
  })
  expect(s.periods[1].check).toBe(true)
  expect(s.growth).toBeUndefined()
  expect(s.periods[2].change).toBeUndefined()
  expect(s.periods[2].description).not.toContain('%')
})

test('a change below display precision does not become an increase in the timeline', () => {
  const result = story(
    { ...previous, revenue: 6.38 },
    { ...flagged, unit: 'crores', revenue: 6.381, profit: 0.61 },
  )
  expect(result.growth?.rate).toBeCloseTo(0.01567)
  expect(result.periods[1].description).toMatch(/little changed/i)
  expect(result.periods[1].headline).not.toMatch(/increased|declined/)
  expect(result.summary.map((p) => (typeof p === 'string' ? p : p.text)).join('')).not.toMatch(
    /grown|fallen/,
  )
})
