import { units } from './format'

type Fields = Record<string, unknown>
export type Source = { position: number; raw: unknown }
type Detail =
  | { kind: 'accounts'; revenue: number; profit: number | null; unit: string; revised: boolean }
  | { kind: 'annual'; count: number }
  | { kind: 'incorporation'; capital: number; directors: string[] }
  | { kind: 'shares'; shares: number; raised: number }
  | { kind: 'loan'; lender: string; amount: number; repayment: boolean }
  | { kind: 'director'; name: string; joined: boolean }

export type Filing = {
  id: string
  form: string
  filed: string
  year: number
  inferred: boolean
  sources: Source[]
} & Detail
export type Account = Extract<Filing, { kind: 'accounts' }>
export type Loan = Extract<Filing, { kind: 'loan' }>
export type Issue = Source & { reason: string }

const isObject = (x: unknown): x is Fields => typeof x === 'object' && !!x && !Array.isArray(x)
const hasText = (x: unknown): x is string => typeof x === 'string' && x.trim().length > 0
const positiveCount = (x: unknown): x is number => Number.isSafeInteger(x) && Number(x) >= 0
const validStart = (y: number) => y >= 1000 && y <= 9998

function parseDate(value: unknown) {
  if (!hasText(value)) return
  const iso = value.trim().replace(/^(\d{2})\/(\d{2})\/(\d{4})$/, '$3-$2-$1')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return
  const d = new Date(iso)
  if (!isNaN(d.valueOf()) && d.toISOString().slice(0, 10) === iso) return iso
}

function declaredYear(raw: unknown) {
  if (!hasText(raw)) return
  const parts = /^(?:FY\s*)?(\d{4})[-–](\d\d|\d{4})$/i.exec(raw.trim())
  if (!parts) return
  const y = Number(parts[1])
  if (validStart(y) && String(y + 1).endsWith(parts[2])) return y
}
function amount(value: unknown, factor = 1) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return
  const paise = value * factor * 100
  if (Math.abs(paise) > Number.MAX_SAFE_INTEGER || Math.abs(paise - Math.round(paise)) > 0.0001) return
  return Math.round(paise) / 100
}
function details(row: Fields, form: string): Detail | undefined {
  switch (form) {
    case 'Accounts': {
      if (!hasText(row.unit)) break
      const unit = row.unit.trim().toLowerCase()
      if (!Object.hasOwn(units, unit)) break
      const revenue = amount(row.revenue, units[unit])
      // A blank profit doesn't invalidate the reported revenue or the filing date.
      // Keep rejecting non-numeric entries instead of coercing them into financial values.
      const profit = row.profit == null ? null : amount(row.profit, units[unit])
      if (revenue != null && profit !== undefined)
        return {
          kind: 'accounts',
          revenue,
          profit,
          unit,
          revised: hasText(row.note) && /^revised$/i.test(row.note.trim()),
        }
      break
    }
    case 'Annual return':
      if (positiveCount(row.shareholders)) return { kind: 'annual', count: row.shareholders }
      break
    case 'Incorporation': {
      const capital = amount(row.capital_inr)
      if (
        capital != null &&
        capital >= 0 &&
        Array.isArray(row.directors) &&
        row.directors.every(hasText)
      )
        return { kind: 'incorporation', capital, directors: row.directors }
      break
    }
    case 'Share allotment': {
      const raised = amount(row.raised_inr)
      if (raised != null && raised >= 0 && positiveCount(row.shares))
        return { kind: 'shares', raised, shares: row.shares }
      break
    }
    case 'Loan repaid':
    case 'Loan registered': {
      const sum = amount(row.amount_inr)
      if (sum != null && sum >= 0 && hasText(row.lender))
        return {
          kind: 'loan',
          lender: row.lender.trim(),
          amount: sum,
          repayment: form === 'Loan repaid',
        }
      break
    }
    case 'Director joined':
    case 'Director left':
      if (hasText(row.name))
        return { kind: 'director', name: row.name.trim(), joined: form === 'Director joined' }
  }
}

function parse(source: Source): Filing | string {
  const row = source.raw
  if (!isObject(row) || !hasText(row.id) || !hasText(row.form)) return 'Missing filing ID or form'
  const filed = parseDate(row.filed)
  if (!filed) return 'Invalid filing date'
  const form = row.form.trim()
  const detail = details(row, form)
  if (!detail) return 'Unsupported form, unit or invalid values'
  const inferred = row.financial_year == null
  if (inferred && (detail.kind === 'accounts' || detail.kind === 'annual'))
    return 'Missing reporting year'
  const year = inferred
    ? +filed.slice(0, 4) - (+filed.slice(5, 7) < 4 ? 1 : 0)
    : declaredYear(row.financial_year)
  if (year == null || !validStart(year)) return 'Invalid financial year'
  return { id: row.id.trim(), form, filed, year, inferred, sources: [source], ...detail }
}

// Compare complete rows, allowing date format and key order to differ.
function fingerprint(f: Filing) {
  const raw = f.sources[0].raw as Fields
  return JSON.stringify(
    Object.keys(raw)
      .sort()
      .map((k) => [k, k === 'filed' ? f.filed : raw[k]]),
  )
}

export function readFile(text: string) {
  const records: Filing[] = []
  const issues: Issue[] = []
  const output = { name: 'Company name unavailable', note: '', records, issues, error: '' }
  let json: unknown
  try {
    json = JSON.parse(text)
  } catch {
    return { ...output, error: 'The file could not be read. Check the JSON format in filings.json.' }
  }
  if (!isObject(json) || !Array.isArray(json.filings))
    return { ...output, error: 'The data needs a list of filings.' }
  if (hasText(json.company)) output.name = json.company.trim()
  if (hasText(json.note)) output.note = json.note
  const byId = new Map<string, Filing[]>()
  json.filings.forEach((raw: unknown, index: number) => {
    const source = { raw, position: index + 1 }
    const row = parse(source)
    if (typeof row === 'string') issues.push({ ...source, reason: row })
    else {
      const group = byId.get(row.id) ?? []
      group.push(row)
      byId.set(row.id, group)
    }
  })
  for (const group of byId.values()) {
    const first = group[0]
    const copy = fingerprint(first)
    if (group.some((f) => fingerprint(f) !== copy)) {
      for (const f of group)
        issues.push({ ...f.sources[0], reason: 'Conflicting records with the same ID' })
    } else {
      first.sources = group.map((f) => f.sources[0])
      records.push(first)
    }
  }
  records.sort(
    (a, b) => a.filed.localeCompare(b.filed) || a.sources[0].position - b.sources[0].position,
  )
  return output
}
