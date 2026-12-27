import { changePercent, fy, isFlatRate, words } from './format'
import type { Period } from './story'
import type { Filing } from './records'

// Keep the describing text and the source of each linked amount together.
export type Fragment = string | { text: string; period: Period; filing?: Filing }
const link = (period: Period, text: string, filing?: Filing) => ({ text, period, filing })

export function introduction(periods: Period[]): Fragment[] {
  if (!periods.length) return []
  const parts: Fragment[] = []
  const opening = periods.find((p) => p.records.some((f) => f.kind === 'incorporation'))
  const start = opening?.records.find((f) => f.kind === 'incorporation')
  const accounts = periods.filter((p) => p.account && !p.check)
  const first = accounts[0]
  const last = accounts.at(-1)

  if (opening && start) {
    parts.push(
      `The company started in ${start.filed.slice(0, 4)} with `,
      link(opening, words(start.capital), start),
      ' in capital',
    )
    if (opening === first && first !== last && first.account) {
      parts.push('. First-year revenue was ', link(first, words(first.account.revenue)))
    }
    parts.push('. ')
  }
  if (!last?.account) {
    parts.push('The available filings do not establish a reliable revenue or profit history.')
    return parts
  }
  if (first && first !== last && first.account && first !== opening) {
    parts.push(
      'The earliest available accounts show ',
      link(first, words(first.account.revenue)),
      ` in revenue for ${fy(first.year)}. `,
    )
  }

  // Choose one meaningful change between the endpoints and respect reporting gaps.
  const recovery = accounts.filter((p) => p.turn === 'return' && p !== last).at(-1)
  const loss = recovery?.comparison
  if (recovery && loss?.profit != null && loss.profit < 0) {
    parts.push(
      `After a loss in ${fy(loss.year)}, it was back in profit by `,
      link(recovery, fy(recovery.year)),
      '. ',
    )
  } else {
    const funding = periods.find(
      (p) => p.year < last.year && p.records.some((r) => r.kind === 'shares' && r.raised > 0),
    )
    const shares = funding?.records.find((r) => r.kind === 'shares' && r.raised > 0)
    if (funding && shares?.kind === 'shares') {
      parts.push(
        `A share allotment ${shares.inferred ? 'filed ' : ''}in ${fy(funding.year)} raised `,
        link(funding, words(shares.raised), shares),
        '. ',
      )
    } else {
      const turn = accounts.filter((p) => p.turn && p !== last).at(-1)
      if (turn) {
        parts.push(
          turn.turn === 'loss' ? 'The company recorded a loss in ' : 'The company was profitable by ',
          link(turn, fy(turn.year)),
          '. ',
        )
      }
    }
  }
  const { revenue, profit } = last.account
  const earlier = first !== last ? first?.account?.revenue : undefined
  const action =
    earlier == null
      ? 'was'
      : earlier > 0 && isFlatRate(changePercent(earlier, revenue))
        ? 'held steady at'
        : revenue > earlier
          ? 'had grown to'
          : revenue < earlier
            ? 'had fallen to'
            : 'was unchanged at'
  parts.push(`In ${fy(last.year)}, revenue ${action} `, link(last, words(revenue)))
  if (profit == null) parts.push('. Profit was unavailable for that year.')
  else if (profit === 0) parts.push(' and the company broke even.')
  else
    parts.push(
      profit < 0 ? ' and the company lost ' : ' and profit was ',
      link(last, words(Math.abs(profit))),
      '.',
    )
  return parts
}
