# Company Story · Architecture walkthrough

## The short version

“I separate what a company filed from what the story can safely claim. Each year keeps every source record, the account selected for display if one qualifies, and the questions raised by that year's filings. The chart and timeline read that result. When someone clicks a figure, the evidence viewer explains the same decision. Changing the order or number of records on screen cannot change which accounts we trust.”

## How the data moves

| File | Responsibility |
| --- | --- |
| `src/data/records.ts` | Parse dates, map April–March years, convert amounts to rupees and preserve the raw rows. Resolve copies with the same ID before sorting. |
| `src/data/story.ts` | Build one period per financial year. Select the accounts, attach review questions to their subject years, identify eligible comparisons and generate timeline entries. |
| `src/data/introduction.ts` | Summarise the selected periods and keep source links with the text. |
| `src/data/evidence.ts` | Assemble the selected year's sources, comparison records and explanations when someone opens a detail view. |
| `App.tsx`, `Performance.tsx`, `Evidence.tsx` | Render the results and handle chart selection, focus, sorting, pagination and dialogs. |

The app builds the story once from the bundled JSON. The files above are local functions and React components. There is no server, state library or extra runtime dependency.

## Why the two failures happened

**Revisions.** The year logic already checked whether the two latest dates were tied. The dialog sorted its own list and compared only the first and last dates. With an October original and two different revisions on 15 December, that second check passed. The order of the December rows could determine which revision the dialog presented as final.

The story now supplies a revision pair only when it has selected a revision and can identify one original. The dialog renders that pair. If the latest dates tie, the figures are withheld, the reason is visible and all submissions remain inspectable. The “Revised” tag on a raw record describes its filing status. It does not prove the story selected it. A later, uniquely dated explicit revision can resolve a tie.

**Loans.** The old dialog saw a loan in the year, found a question sharing an account with that year and assumed the question concerned repayment. The unit check shared an account, so the assumption failed even with no repayment in the file.

Questions now have an explicit kind. A loan timing question carries an earlier repayment and a later registration with matching lender and amount. Both relevant years reference that question. A unit question belongs to the year under review. Its neighbouring accounts are supporting records. Sharing a comparison year cannot create a loan warning. Matching names and amounts still cannot establish that two filings concern the same loan.

## What I tested

Run `npm test -- src/Evidence.test.tsx --reporter=verbose` for the two reproductions. The tests load separate JSON fixtures from `src/test-data` and use React's static renderer to check the text a reader sees. Testing only the year object would have missed both defects.

Run `npm test` for additional checks covering reversed input, a later resolution, a filtered filing list, genuine cross-year loan warnings, unrelated lenders and dates, null profit, partial first years and changes below display precision. Run `npm run build` to type-check and build the static site.

## Trade-offs worth explaining

- If the filings cannot establish an order, the user can inspect the conflicting values without seeing a fabricated winner. A timestamp or authoritative supersession reference could support a stronger rule later.
- A percentage comparison excludes an incorporation year as its baseline, even if a flagged year sits between the two endpoints. A movement rounding to 0.0% reads as steady. The calculation still uses the unrounded inputs.
- The review questions are prompts for due diligence. The application cannot verify a reporting unit or determine a loan balance from these records.
