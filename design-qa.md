# Company Story visual review

**Scope** — Chromium at 1440 × 960 and a 360 × 800 touch viewport. The supplied FileSure screenshots show other sections of a different company profile. They establish typography, grouping, spacing, colour and financial conventions. The Company Story layout follows the written brief. No mobile reference or official font and brand assets were supplied.

**First pass** — Compared with Overview and Funding, the desktop grouping kept the chart and the meeting questions visible together. Financials informed the Chart and Table selector, and Documents informed the filing detail. The smallest positive profit rounded to less than 0.01 crore. The mobile name wrapped awkwardly and reaching questions required scrolling past both plots. The revision comparison was preceded by an unnecessary growth calculation.

**Changes verified** — The lower chart now uses lakh units for this file. The disputed profit appears as 0.77. The company name wraps across two balanced lines on mobile, and the question count jumps directly to the questions. The revised year opens with a side-by-side comparison. The unavailable year has a visible gap, with director changes in the corresponding chapter. On desktop the two timelines of bars share the same year positions. At 360 px the compact year labels and guidance fit without horizontal page scrolling.

**Evidence** — See the accompanying desktop and mobile screenshots of the overview, full journey, table, reporting unit, loan and revision views. The static build was exercised with mouse and touch emulation, keyboard opening and dismissal, and a check that focus returns after closing the filing list. Production checks detected no console errors, broken assets or horizontal overflow in the inspected views.

**Story and interactions** — At 360 px, the short introduction, the jump to questions, the latest figures and the revenue chart fit on the first screen. The desktop hover image shows positive revenue alongside a loss for the same year. Keyboard focus displays the same pair. The timeline uses three filled markers in the supplied history. The recovery after the accounts gap is described as a result known by the next reported year.

**Missing profit** — With a temporary copy of the input, the latest profit was set to null. Revenue stayed on the chart. Profit and margin were unavailable, the previous year's unit warning stayed visible and the comparison still used the two endpoints two years apart. Swapping in a different company changed the summary, dates and amounts. These checks did not modify the supplied file.

**Limits** — Chromium emulation only. Physical devices, other engines and a full accessibility audit are outside this visual review.

final result: passed
