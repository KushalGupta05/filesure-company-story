# Company Story

A frontend-only React and TypeScript feature for a one-minute review of company filings. The charts, questions, timeline and evidence all read the same local source. There is no API, analytics service or runtime dependency on a model. Inter is packaged with the app.

## Run locally

Use Node 22.12+ or Node 24 and npm.

- `npm ci` installs the locked dependencies.
- `npm run dev` starts Vite. Open the local address printed by Vite.
- `npm test` runs the data checks.
- `npm run build` type-checks the project and produces a static `dist/` directory.
- `npm run preview` serves that build locally. Use an HTTP server for the static files. Asset paths are relative so the build works in a subdirectory.

## Review the experience

The introduction covers the company's beginnings, a turning point and the latest accounts. The purple amounts open the supporting records. Hover or use Tab on either chart to see revenue and profit for the same year. Click or tap a year to inspect the accounts.

Select a table amount, question or “View supporting filings” to inspect the evidence. Expand an original entry to see its raw fields. Close with Escape, the close button or a click outside. On phones the evidence opens as a bottom sheet and the axis shows the last two digits of the March year. The year-by-year section starts at the earliest year and can be reversed.

## Source and decisions

Replace `src/data/filings.json` with a file of the same shape and rebuild to change companies. The original fixture is included byte for byte. Vite imports the text and the app parses it, so malformed JSON has an error state. The file and all included raw rows are visible to site visitors.

- `src/data/records.ts` reads and validates the records. It recognises ISO dates and day/month/year dates, keeps raw source rows, collapses equal IDs and matching contents after date normalisation, and excludes conflicting IDs. Unknown forms and invalid rows remain inspectable. Accounts require an explicit reporting year. Events without one are assigned by filing date to the April–March year. A filing date can differ from the effective date.
- `src/data/story.ts` selects one account per year, builds the full period range, identifies review questions and writes chapters with condition-based templates. Multiple accounts are used only if the latest is explicitly revised with a distinct filing date. Unresolved conflicts and missing years receive no invented values.
- `src/data/introduction.ts` builds a short introduction from available filings. It uses the earliest and latest unflagged accounts and prefers a return to profit as the middle of the story. The timeline highlights changes between profit and loss. A missing year leaves the timing of the change open.
- A null or omitted profit leaves valid revenue available for comparison and unit checks. Profit and margin appear as unavailable. A reported zero means break-even. A revised account never inherits a missing value from the original.
- The review rule flags a positive revenue value when it is at least ten times larger or smaller than **both** immediate neighbours in the same direction. This heuristic asks for verification. It cannot confirm a unit error. Growth omits these comparisons, using labelled endpoints when possible. There is no growth percentage across a missing year in the supplied file. Calculations use monetary amounts before display rounding.
- The loan check looks for an earlier repayment with the same lender name and rupee amount as a later registration. Both records are shown. They may describe separate facilities. No balance or debt status is inferred.
- `src/data/format.ts` handles Indian number formatting. `Performance.tsx` aligns charts on the same financial years. Chart labels use compact rounded amounts. Source details give the original amounts, conversion factors and rupee totals. Margin is reported profit divided by revenue.
- The charts and table show at most nine periods per window. The year-by-year view starts with twelve entries. Long lists of filings and extra questions are disclosed in batches. Long names can be expanded and long text wraps.

The FileSure wordmark and mark are illustrative, drawn for this take-home from the visual direction in the references. This is fictional sample data and the source does not contain document download links.

## Evidence and regression checks

See [Architecture walkthrough](ARCHITECTURE.md) for the account selection rules and the path from raw rows to a displayed number. The two JSON files in `src/test-data/` are isolated test inputs. They are excluded from the production bundle. Run `npm test -- src/Evidence.test.tsx --reporter=verbose` to check the rendered dialog for a tie between revisions and a registration in a year flagged for units.
