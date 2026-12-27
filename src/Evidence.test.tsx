import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { EvidenceDialog, yearEvidence, type Evidence } from './Evidence'
import { buildStory } from './data/story'
import tied from './test-data/tied-revisions.json?raw'
import registrationOnly from './test-data/registration-only.json?raw'

// Exercise the actual dialog. A data-only assertion would miss a contradictory UI claim.
function dialog(details: Evidence) {
  const html = renderToStaticMarkup(<EvidenceDialog details={details} dismiss={() => {}} />)
  return html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

test('two latest revisions tied on date withhold figures in the story AND the evidence', () => {
  const story = buildStory(tied)
  const year = story.periods[0]
  expect(year.account).toBeUndefined()
  expect(year.conflict).toBe(true)
  expect(year.description).toMatch(/withheld/i)
  const text = dialog(yearEvidence(year, story))
  for (const id of ['original', 'revision-A', 'revision-B']) expect(text).toContain(id)
  expect(text).not.toMatch(/used throughout the story|revision history/i)
  expect(text).toMatch(/withheld|no figures were selected/i)
})

test('a registration in the year flagged for units provides no evidence of repayment', () => {
  const story = buildStory(registrationOnly)
  const year = story.periods[1]
  expect(year.check).toBe(true)
  expect(story.questions).toHaveLength(1)
  expect(year.events.join(' ')).toMatch(/registration/i)
  const details = yearEvidence(year, story)
  const text = dialog(details)
  expect(text).toContain('Loan registered')
  expect(text).toContain('Check the units')
  expect(details.records.map(r => r.id).sort()).toEqual(['flagged', 'next', 'previous', 'registration'])
  expect(text).not.toMatch(/repayment|repaid/i)
})
