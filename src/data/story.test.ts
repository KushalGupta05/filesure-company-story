import { expect, test } from 'vitest'
import source from './filings.json?raw'
import { buildStory } from './story'
import { LAKH, CRORE } from './format'

const example = buildStory(source)
const story = (...filings: unknown[]) => buildStory(JSON.stringify({ company: 'Example', filings }))
const account = {
  id: 'example',
  form: 'Accounts',
  financial_year: '2011-12',
  filed: '2012-10-12',
  unit: 'rupees',
  revenue: 20,
  profit: 0,
}

test('all input entries are accounted for and the repeated date counts once', () => {
  const input = JSON.parse(source)
  expect(example.records.flatMap((r) => r.sources)).toHaveLength(input.filings.length)
  expect(example.records).toHaveLength(input.filings.length - 1)
  expect(example.records.filter((r) => r.sources.length === 2)).toHaveLength(1)
  expect(example.issues).toEqual([])
  const shuffled = buildStory(JSON.stringify({ ...input, filings: input.filings.reverse() }))
  expect(shuffled.periods.map((p) => p.account?.profit)).toEqual(
    example.periods.map((p) => p.account?.profit),
  )
  expect(shuffled.growth?.rate).toEqual(example.growth?.rate)
})

test('same ID with conflicting amounts is quarantined', () => {
  const result = story(account, { ...account, revenue: 123 })
  expect(result.records).toHaveLength(0)
  expect(result.issues).toHaveLength(2)
})

test('normalises dates without rolling invalid dates into the next month', () => {
  expect(story({ ...account, filed: '29/02/2012' }).last?.filed).toBe('2012-02-29')
  expect(story({ ...account, filed: '31/02/2012' }).issues).toHaveLength(1)
})

test('reporting year wins over filing date and events use April–March', () => {
  const event = { form: 'Director left', name: 'Example' }
  const result = story(
    { ...account, filed: '2015-04-01' },
    { ...event, id: 'first', filed: '2013-03-31' },
    { ...event, id: 'second', filed: '2013-04-01' },
  )
  expect(result.periods.map((p) => p.year)).toEqual([2011, 2012, 2013])
  expect(result.periods[0].account?.inferred).toBe(false)
  expect(result.periods[1].records[0].inferred).toBe(true)
  const issue = example.periods.find((p) => p.records.some((r) => r.kind === 'shares'))!
  expect(issue.account).toBeDefined()
  expect(issue.events.join(' ')).toContain('45 lakh')
})

test('an explicit revision replaces the original and both remain accessible', () => {
  const revised = example.periods.find((p) => p.account?.revised)!
  expect(revised.accounts.map((r) => r.revenue)).toEqual([402.9 * LAKH, 412.9 * LAKH])
  expect(revised.account?.profit).toBe(29.8 * LAKH)
  const conflict = story(account, { ...account, id: 'other', filed: '2013-01-01', profit: 5 })
  expect(conflict.periods[0].conflict).toBe(true)
  expect(conflict.latest).toBeUndefined()
})

test('unit anomaly is retained, growth uses two clear endpoints and unrounded inputs', () => {
  const check = example.periods.find((p) => p.check)!
  expect(check.account?.revenue).toBe(891000)
  expect(check.account?.profit).toBe(77000)
  expect(check.change).toBeUndefined()
  expect(example.growth?.base.revenue).toBe(6.38 * CRORE)
  expect(example.growth?.rate).toBeCloseTo(76.26959)
  expect(example.margin).toBeCloseTo(9.09657)
  expect(example.questions).toHaveLength(2)
})

test('gap is preserved alongside the director filings', () => {
  const gap = example.periods.find((p) => !p.account)!
  expect(gap.records.map((r) => r.kind)).toEqual(['director', 'director'])
  expect(example.periods[example.periods.indexOf(gap) + 1].change).toBeUndefined()
})

test('the loan question displays both filings in date order', () => {
  const pair = example.questions.find((q) => q.records[0].kind === 'loan')!
  expect(pair.records.map((r) => r.form)).toEqual(['Loan repaid', 'Loan registered'])
  expect(pair.records[0].filed < pair.records[1].filed).toBe(true)
})

test('malformed, blank, unsupported, and partial inputs are safe', () => {
  for (const value of ['', '{', '[]', '{"filings":null}']) expect(buildStory(value).error).toBeTruthy()
  expect(story().periods).toEqual([])
  const partial = story(
    null,
    {},
    { ...account, unit: 'unknown' },
    { ...account, profit: '8' },
    { ...account, financial_year: '2011-15' },
    account,
  )
  expect(partial.issues).toHaveLength(5)
  expect(partial.records).toHaveLength(1)
  expect(story({ ...account, revenue: 0 }).margin).toBeUndefined()
})

test('large collections retain source details without unbounded chapters', () => {
  const data = Array.from({ length: 3000 }, (_, i) => ({
    id: String(i),
    name: 'X'.repeat(200),
    form: 'Director joined',
    filed: '2010-02-03',
  }))
  const result = story(...data)
  expect(result.records).toHaveLength(data.length)
  expect(result.periods).toHaveLength(1)
  expect(result.periods[0].events[0].length).toBeLessThan(100)
})

test('null profit preserves the latest revenue, comparison endpoints and unit question', () => {
  const input = JSON.parse(source)
  const latest = input.filings.find((row: { id: string }) => row.id === example.latest?.id)
  latest.profit = null
  const partial = buildStory(JSON.stringify(input))
  expect.soft(partial.latest?.year).toBe(example.latest?.year)
  expect.soft(partial.latest?.profit).toBeNull()
  expect.soft(partial.latest?.revenue).toBe(example.latest?.revenue)
  expect.soft(partial.issues).toHaveLength(0)
  expect.soft(partial.margin).toBeUndefined()
  expect.soft(partial.growth?.rate).toBeCloseTo(76.26959)
  expect.soft(partial.questions.map((q) => q.title)).toEqual(example.questions.map((q) => q.title))
  expect.soft(partial.periods.at(-2)?.check).toBe(true)
  expect.soft(partial.periods.at(-1)?.description).toMatch(/profit.*unavailable/i)
})

const summary = (result: typeof example) =>
  result.summary.map((part) => (typeof part === 'string' ? part : part.text)).join('')

test('summary is short, traceable and rebuilt from the supplied company records', () => {
  expect(summary(example).split(/\s+/).length).toBeLessThanOrEqual(55)
  for (const part of example.summary) {
    if (typeof part !== 'string') {
      expect(part.period.records.length).toBeGreaterThan(0)
      expect(part.period.check).toBe(false)
    }
  }
  const opening = {
    id: 'open',
    form: 'Incorporation',
    capital_inr: 500000,
    directors: [],
    filed: '2011-04-05',
  }
  const next = {
    ...account,
    id: 'later',
    filed: '2013-10-12',
    financial_year: '2012-13',
    revenue: 7,
    profit: -1,
  }
  const result = story(next, opening, account)
  expect(summary(result)).toContain('₹5 lakh')
  expect(summary(result)).toContain('fallen to ₹7')
  expect(summary(result)).toContain('lost ₹1')
  expect(summary(result)).not.toContain('profitable again')
  expect(summary(story())).toBe('')
  expect(summary(story(opening))).toMatch(/available filings/)
})

test('turns distinguish the first profit, a reversal and a recovery across a gap', () => {
  expect(example.periods.flatMap((p) => p.turn ?? [])).toEqual(['first-profit', 'loss', 'return'])
  expect(example.periods.find((p) => p.check)?.turn).toBeUndefined()
  expect(example.periods.find((p) => !p.account)?.turn).toBeUndefined()
})
test('zero profit is break-even, but a blank is never zero or a return to profit', () => {
  const later = {
    ...account,
    id: 'later',
    financial_year: '2012-13',
    filed: '2013-10-12',
    profit: 5,
    revenue: 40,
  }
  const result = story({ ...account, profit: null }, later)
  expect(result.periods[0].account?.profit).toBeNull()
  expect(result.periods[1].turn).toBeUndefined()
  expect(result.growth?.rate).toEqual(100)
  expect(story(account).margin).toBe(0)
  expect(summary(story(account))).toContain('broke even')
  expect(summary(story({ ...account, profit: undefined }))).toContain('unavailable')
})
test('a partial revision never borrows the superseded profit', () => {
  const revised = {
    ...account,
    id: 'revision',
    filed: '2012-11-08',
    note: 'Revised',
    revenue: 30,
    profit: null,
  }
  const result = story({ ...account, profit: 10 }, revised)
  expect(result.latest?.profit).toBeNull()
  expect(result.latest?.revenue).toBe(30)
  expect(result.margin).toBeUndefined()
  expect(result.periods[0].accounts).toHaveLength(2)
})

test('unchanged shareholder counts stay in the evidence without repeating the sentence', () => {
  const record = {
    form: 'Annual return',
    shareholders: 3,
    filed: '2012-11-08',
    financial_year: '2011-12',
    id: 'one',
  }
  const next = { ...record, id: 'two', financial_year: '2012-13', filed: '2013-10-01' }
  const result = story(record, next)
  expect(result.periods[0].events.join(' ')).toContain('3 shareholders')
  expect(result.periods[1].events).toEqual([])
  expect(result.periods[1].records[0].form).toBe('Annual return')
  expect(story(record, { ...next, shareholders: 6 }).periods[1].events.join(' ')).toContain(
    '6 shareholders',
  )
})
