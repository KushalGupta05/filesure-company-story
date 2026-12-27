import { type Account, type Filing, type Loan, readFile } from './records'
import { introduction } from './introduction'
import { CRORE, changePercent, date, digits, fy, isFlatRate, percent, shortened, words } from './format'

export type Period = {
  year: number
  records: Filing[]
  accounts: Account[]
  account?: Account
  revision?: Revision
  conflict: boolean
  check: boolean
  questions: Question[]
  headline: string
  description: string
  events: string[]
  comparison?: Account
  change?: number
  turn?: 'first-profit' | 'return' | 'loss'
}
export type Revision = { original: Account; revised: Account }
type Review = { title: string; detail: string }
type AccountQuestion = Review & { kind: 'unit' | 'conflict'; year: number; records: Account[] }
type LoanQuestion = Review & { kind: 'loan'; records: [Loan, Loan] }
export type Question = AccountQuestion | LoanQuestion
export type Story = ReturnType<typeof buildStory>
export type Growth = { base: Account; current: Account; rate: number }
const isAccount = (record: Filing): record is Account => record.kind === 'accounts'
function period(year: number, records: Filing[]): Period {
  // readFile orders by normalised filing date. Row order never breaks a date tie.
  const accounts = records.filter(isAccount)
  const last = accounts.at(-1)
  const tied = !!last && accounts.at(-2)?.filed === last.filed
  const conflict = accounts.length > 1 && (tied || !last?.revised)
  const account = conflict ? undefined : last
  const originals = accounts.filter((a) => !a.revised)
  const revision =
    account?.revised && originals.length === 1
      ? { original: originals[0], revised: account }
      : undefined
  const questions: Question[] = []
  if (conflict && last) {
    const reason = tied
      ? `Multiple accounts share the latest filing date, ${date(last.filed)}.`
      : 'The latest accounts are not marked as a revision.'
    questions.push({
      kind: 'conflict',
      year,
      records: accounts,
      title: `Which ${fy(year)} accounts apply?`,
      detail: `${reason} Figures are withheld until the correct filing is confirmed.`,
    })
  }
  return {
    year,
    records,
    accounts,
    account,
    revision,
    questions,
    check: false,
    conflict,
    headline: '',
    description: '',
    events: [],
  }
}

// A scale discontinuity is a reason to check the source, never a unit correction.
function unitQuestion(p: Period, before?: Account, after?: Account): AccountQuestion | undefined {
  const a = p.account
  if (!a || !before || !after || a.revenue <= 0 || before.revenue <= 0 || after.revenue <= 0) return
  const ratios = [before.revenue / a.revenue, after.revenue / a.revenue]
  if (!ratios.every((r) => r >= 10) && !ratios.every((r) => r <= 0.1)) return
  return {
    kind: 'unit',
    year: a.year,
    title: `Are the ${fy(a.year)} units correct?`,
    detail: `Revenue is listed as ${words(a.revenue)}. The surrounding years show ${words(before.revenue)} and ${words(after.revenue)}. Check the ${a.profit == null ? 'revenue unit' : 'units for revenue and profit'}.`,
    records: [before, ...p.accounts, after],
  }
}

function loanQuestions(records: Filing[]): LoanQuestion[] {
  const repayments = new Map<string, Loan>()
  const result: LoanQuestion[] = []
  for (const f of records) {
    if (f.kind !== 'loan') continue
    const key = f.lender.toLowerCase() + '|' + f.amount
    if (f.repayment) {
      if (!repayments.has(key)) repayments.set(key, f)
      continue
    }
    const prior = repayments.get(key)
    if (!prior || prior.filed === f.filed) continue
    result.push({
      kind: 'loan',
      title: `Which loan was repaid?`,
      detail: `A ${words(f.amount)} repayment to ${shortened(f.lender, 50)} was filed before a registration for the same amount. The records may refer to different loans.`,
      records: [prior, f],
    })
    repayments.delete(key)
  }
  return result
}

function milestones(p: Period, previous?: Period) {
  const items: string[] = []
  // Combine a pair only when both entries belong in this chapter.
  const paired = new Map<Loan, LoanQuestion>()
  for (const q of p.questions) {
    if (q.kind === 'loan' && q.records.every((f) => f.year === p.year))
      for (const loan of q.records) paired.set(loan, q)
  }
  const directors = p.records.filter((r) => r.kind === 'director')
  const both =
    directors.length === 2 &&
    directors[0].filed === directors[1].filed &&
    directors[0].joined !== directors[1].joined
  for (const f of p.records) {
    switch (f.kind) {
      case 'annual':
        if (previous?.records.some((r) => r.kind === 'annual' && r.count === f.count)) break
        items.push(`The annual return lists ${digits(f.count)} shareholder${f.count === 1 ? '' : 's'}.`)
        break
      case 'incorporation': {
        const people = f.directors.slice(0, 3).map((n) => shortened(n, 40))
        if (f.directors.length > 3) people.push(`${f.directors.length - 3} others`)
        const names = new Intl.ListFormat('en-IN').format(people)
        items.push(
          `The company started with ${words(f.capital)} in capital${names ? ' and ' + names + ' as ' + (people.length > 1 ? 'directors' : 'director') : ''}.`,
        )
        break
      }
      case 'shares':
        items.push(
          f.raised > 0
            ? `The company raised ${words(f.raised)} by allotting ${digits(f.shares)} shares.`
            : `The company allotted ${digits(f.shares)} shares without raising new funds.`,
        )
        break
      case 'loan': {
        const question = paired.get(f)
        if (question) {
          if (f === question.records[0]) items.push(question.detail)
          break
        }
        items.push(
          `A ${words(f.amount)} loan ${f.repayment ? 'repayment' : 'registration'} with ${shortened(f.lender, 50)} was filed on ${date(f.filed)}.`,
        )
        break
      }
      case 'director':
        if (both) {
          if (f === directors[0]) {
            const [left, joined] = f.joined ? [directors[1], f] : directors
            items.push(
              `Filings on ${date(f.filed)} record ${shortened(left.name, 60)} leaving the board and ${shortened(joined.name, 60)} joining.`,
            )
          }
        } else items.push(`${shortened(f.name, 60)} ${f.joined ? 'joined' : 'left'} the board.`)
    }
  }
  return items
}

function describe(p: Period, hasProfit: boolean, previous?: Period, earlier?: Period) {
  const a = p.account
  const prev = previous?.check ? undefined : previous?.account
  const opening = p.records.some((r) => r.kind === 'incorporation')
  const director = p.records.some((r) => r.kind === 'director')
  p.events = milestones(p, previous)
  if (!a) {
    p.headline = p.conflict
      ? 'Different accounts need checking'
      : director
        ? 'The board changed'
        : opening
          ? 'The company was incorporated'
          : p.events.length
            ? 'Other filings on record'
            : 'A gap in the accounts'
    p.description =
      p.questions.find((q) => q.kind === 'conflict')?.detail ??
      'No accounts are available for this year, so revenue and profit are unknown.'
    return
  }
  if (p.check) {
    p.headline = 'The reporting unit needs a closer look'
    p.description = `Revenue was filed in ${a.unit}. The difference from nearby years makes growth comparisons unreliable.${a.profit == null ? ' Profit is unavailable.' : ''}`
    return
  }
  if (opening) {
    p.headline =
      a.profit == null
        ? 'The company was incorporated'
        : a.profit === 0
          ? 'The company broke even in its first year'
          : `A first-year ${a.profit < 0 ? 'loss' : 'profit'} of ${words(Math.abs(a.profit))}`
    if (a.profit == null) p.description = 'Profit is unavailable for the incorporation year.'
    return
  }

  const base = earlier?.account
  if (base) {
    p.comparison = base
    if (
      base.revenue > 0 &&
      !earlier?.records.some((f) => f.kind === 'incorporation') &&
      (prev || (previous?.check && base.year === p.year - 2))
    ) {
      p.change = changePercent(base.revenue, a.revenue)
    }
  }

  const profit = a.profit
  const prior = base?.profit
  const crossed = Math.floor(a.revenue / CRORE) * CRORE
  const raised = p.records.find((r) => r.kind === 'shares' && r.raised > 0)
  if (profit != null && prior != null && prior <= 0 && profit > 0) {
    p.turn = hasProfit ? 'return' : 'first-profit'
    p.headline = hasProfit ? 'Back in profit' : 'The first reported profit'
  } else if (profit != null && prior != null && prior >= 0 && profit < 0) {
    p.turn = 'loss'
    p.headline = prior > 0 ? 'A swing from profit to loss' : 'The company reported a loss'
  } else if (profit != null && prior != null && prior < CRORE && profit > CRORE) {
    p.headline = `Profit crossed ${words(CRORE)}`
  } else if (prev && p.change != null && p.change > 100) {
    p.headline = 'Revenue more than doubled in a year'
  } else if (crossed > 0 && base && base.revenue < crossed) {
    p.headline = `Revenue ${a.revenue > crossed ? 'crossed' : 'reached'} ${words(crossed)}`
  } else if (p.change != null && isFlatRate(p.change)) p.headline = 'Revenue held steady'
  else if (prev && a.revenue > prev.revenue) p.headline = 'Revenue increased'
  else if (prev && a.revenue < prev.revenue) p.headline = 'Revenue declined'
  else if (a.revised) p.headline = 'The accounts were revised'
  else if (profit == null) p.headline = 'Revenue reported without profit figures'
  else
    p.headline =
      profit < 0
        ? 'The company reported a loss'
        : profit > 0
          ? 'A profitable year'
          : 'The company broke even'

  // The amounts are already displayed beside the chapter. Describe what changed.
  if (p.turn && base && prior != null && profit != null) {
    if (!prev) {
      const gap =
        previous && !previous.accounts.length
          ? `The ${fy(previous.year)} accounts are missing, so we can’t date the change more precisely.`
          : 'The intervening figures need checking.'
      p.description = `${a.revised ? 'The revised accounts' : 'The accounts'} show ${profit > 0 ? 'a profit' : 'a loss'} after ${prior === 0 ? 'breaking even' : prior < 0 ? 'a loss' : 'a profit'} in ${fy(base.year)}. ${gap}`
    } else if (p.turn === 'loss') {
      const sales =
        p.change != null && p.change < 0 && !isFlatRate(p.change)
          ? `Revenue fell ${percent(-p.change)}. `
          : ''
      p.description = `${sales}The previous year’s ${prior > 0 ? words(prior) + ' profit' : 'break-even result'} gave way to a ${words(-profit)} loss.`
    } else {
      p.description = `After ${prior < 0 ? 'losing ' + words(-prior) : 'breaking even'} the previous year, the company earned ${words(profit)}.`
    }
  } else if (p.change != null && base) {
    const rate = p.change
    if (previous?.check) {
      const difference = isFlatRate(rate)
        ? 'in line with'
        : `${percent(Math.abs(rate))} ${rate < 0 ? 'below' : 'above'}`
      p.description = `Revenue was ${difference} ${fy(base.year)}. The intervening year’s units still need checking.`
    } else if (raised && rate > 100) {
      p.description = `Sales rose from ${words(base.revenue)} to ${words(a.revenue)}.`
    } else {
      p.description = isFlatRate(rate)
        ? 'Revenue was little changed from the previous year.'
        : `Revenue ${rate > 0 ? 'grew' : 'fell'} ${percent(Math.abs(rate))} from the previous year.`
    }
  }
  if (profit == null) p.description = (p.description + ' Profit is unavailable for this year.').trim()
  if (!p.description && !p.events.length) p.description = `Reported revenue was ${words(a.revenue)}.`
}

export function buildStory(text: string) {
  const file = readFile(text)
  const groups = new Map<number, Filing[]>()
  for (const row of file.records) {
    const group = groups.get(row.year) ?? []
    group.push(row)
    groups.set(row.year, group)
  }
  const years = [...groups.keys()].sort((a, b) => a - b)
  const periods: Period[] = []
  for (let y = years[0]; y <= years[years.length - 1]; y++) periods.push(period(y, groups.get(y) ?? []))
  periods.forEach((p, i) => {
    const question = unitQuestion(p, periods[i - 1]?.account, periods[i + 1]?.account)
    p.check = !!question
    if (question) p.questions.push(question)
  })
  const questions = periods.flatMap((p) => p.questions)
  // A question belongs to its subject year(s). Comparison accounts are only context.
  for (const loan of loanQuestions(file.records)) {
    questions.push(loan)
    for (const year of new Set(loan.records.map((r) => r.year)))
      periods[year - years[0]].questions.push(loan)
  }
  let earlier: Period | undefined
  let hasProfit = false
  for (let i = 0; i < periods.length; i++) {
    const p = periods[i]
    describe(p, hasProfit, periods[i - 1], earlier)
    if (p.account && !p.check) {
      earlier = p
      if (p.account.profit != null && p.account.profit > 0) hasProfit = true
    }
  }
  const lastWithAccounts = periods.filter((p) => p.account).at(-1)
  const latest = lastWithAccounts?.account
  const base = lastWithAccounts?.comparison
  const change = lastWithAccounts?.change
  const growth: Growth | undefined =
    latest && base && change != null ? { current: latest, base, rate: change } : undefined
  const margin =
    latest?.profit != null && latest.revenue > 0 ? (latest.profit / latest.revenue) * 100 : undefined
  const incorporated = file.records.find((f) => f.kind === 'incorporation')
  return {
    ...file,
    summary: introduction(periods),
    periods,
    questions,
    latestPeriod: lastWithAccounts,
    latest,
    growth,
    margin,
    incorporated,
    last: file.records.at(-1),
  }
}
