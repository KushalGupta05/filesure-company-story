export const LAKH = 100_000
export const CRORE = 100 * LAKH
export const units: Record<string, number> = { rupees: 1, lakhs: LAKH, crores: CRORE }

export function fy(start: number) {
  return `FY ${start}–${String(start + 1).slice(-2)}`
}

const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
})
export const date = (iso: string) => dateFormat.format(new Date(iso))
export const digits = (n: number, min = 0, max = Math.max(min, 2)) =>
  n
    .toLocaleString('en-IN', { minimumFractionDigits: min, maximumFractionDigits: max })
    .replace('-', '−')

export function money(n: number, fixed = false) {
  const abs = Math.abs(n)
  const [factor, suffix] =
    abs >= CRORE
      ? ([CRORE, ' Cr'] as const)
      : abs >= LAKH
        ? ([LAKH, ' L'] as const)
        : ([1, ''] as const)
  return `${n < 0 ? '−' : ''}₹${digits(abs / factor, fixed && factor > 1 ? 2 : 0)}${suffix}`
}
export const exact = (n: number) => `${n < 0 ? '−' : ''}₹${digits(Math.abs(n))}`
export const percent = (n: number) => `${digits(n, 1, 1)}%`
// A movement that rounds to 0.0% should read the same way in every view.
export const isFlatRate = (rate: number) => Math.abs(rate) < 0.05
export const changePercent = (from: number, to: number) => (to / from - 1) * 100
export const words = (n: number) => money(n).replace(/ Cr$/, ' crore').replace(/ L$/, ' lakh')
export function shortened(s: string, max = 85) {
  return s.length > max ? s.slice(0, max).trimEnd() + '…' : s
}

export const displayAmount = (amount: number | null) =>
  amount == null ? 'Unavailable' : money(amount, true)
export const negative = (amount: number | null) => amount != null && amount < 0
