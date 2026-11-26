# 03: Feature change: Fees on the Commission Quote

Extends [02: Generate Commission Quote](02-commission-quote-feature.md). This doc describes only what changes; everything not mentioned here stays as doc 02 describes it. Scenario numbering continues from doc 02, and changed scenarios are marked `*`.

## 1. Overview

**As a** user, **I want to** see the fees that come with a commission quote **so that** I know the full cost the Commission Quote API has attached to it.

- The Commission Quote API now returns a `fees` list with each quote:

  ```json
  "fees": [
    { "type": "ESTABLISHMENT", "amount": 120.00 },
    { "type": "ADMIN", "amount": 30.00 }
  ]
  ```

- The result panel shows each fee: its type **exactly as the API sends it**, and its amount as currency.
- Fee types will change over time. A new type must work with no code change.
- The API may add more fields later. An unknown field must never break a quote.
- `fees` is meant to be on every response, but a quote whose fees aren't available is still shown.

### Use case scenarios

**Main flow**

| #   | Scenario           | Given                                                           | When                         | Then                                                                                                                          |
| --- | ------------------ | --------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| S1* | Generate a quote   | All three fields are valid                                      | The user clicks **Generate** | The button shows "Generating…", then the quote ID, commission rate, total commission **and fees** are shown                   |
| S3* | Generate again     | A quote with fees is shown                                      | The user changes a value     | The whole quote, fees included, disappears as soon as the value changes; the new quote and its fees are shown after the click |
| S4  | Fees shown         | The API returns `fees: [{ ESTABLISHMENT, 120 }, { ADMIN, 30 }]` | The quote is shown           | One row per fee, in the API's order: the type exactly as sent (`ESTABLISHMENT`) and the amount as currency (`$120.00`)        |
| S5  | New fee type       | The API returns a type not seen before (e.g. `BROKER_REVIEW`)   | The quote is shown           | It is shown like any other fee. Nothing is rejected and no code change is needed                                              |
| S6  | No fees            | The API returns `fees: []`                                      | The quote is shown           | The Fees section shows "No fees"                                                                                              |
| S7  | API adds fields    | The response has fields we don't know, on the quote or on a fee | The quote is shown           | They are ignored and the quote is shown                                                                                       |
| S8  | Same type twice    | Two fees have the same type                                     | The quote is shown           | Both rows are shown as sent; they are not merged                                                                              |
| S9  | Fees not available | The API returns a `201` without `fees`, or with `fees: null`    | The quote is shown           | The quote is shown, and the Fees section shows "Fees aren't available for this quote." The server logs a warning              |

**Hop 2: errors between the app route and the Commission Quote API**

| #    | Scenario            | Given                                                                                                                                                   | When                         | Then                                                                                                          |
| ---- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------- |
| E10* | Unexpected response | As doc 02, and also: `fees` is present but is not an array (a string, a number or an object)                                                            | The user clicks **Generate** | The **generic error** is shown; the server logs the mismatch and which field failed                           |
| E22  | Bad fee entry       | Any entry in `fees` is not an object, has a `type` that is missing, not a string or blank, or has an `amount` that is missing, not a number or negative | The user clicks **Generate** | The **whole quote is rejected**: the **generic error** is shown; the server logs which entry and field failed |

**Hop 1: errors between the UI and the app route**

| #    | Scenario                               | Given                                                                              | When                         | Then                                                                      |
| ---- | -------------------------------------- | ---------------------------------------------------------------------------------- | ---------------------------- | ------------------------------------------------------------------------- |
| E17* | Unexpected response from the app route | As doc 02, and also: a `success` reply whose quote's `fees` don't match the schema | The user clicks **Generate** | The **generic error** is shown; details are logged to the browser console |

Doc 02's other scenarios (E1–E9, E11–E16, E18–E21) are unchanged. The fees add no input and no new hop.

**Messages the user can see**

| Message            | Text                                                                   | Used for        |
| ------------------ | ---------------------------------------------------------------------- | --------------- |
| Generic error      | Unchanged: "We couldn't generate a quote right now. Please try again." | E10*, E17*, E22 |
| Fees heading       | "Fees"                                                                 | S4–S9           |
| No fees            | "No fees"                                                              | S6              |
| Fees not available | "Fees aren't available for this quote."                                | S9              |

**Why a bad entry rejects the whole quote (E22):** skipping it would show a quote that looks complete but leaves out a fee, so the cost the user reads is too low and nothing on screen says so. `amount` is always a number by contract; anything else is a contract violation, like any other E10 mismatch.

**Why "not available" and "no fees" are shown differently (S6 vs S9):** `[]` means the API says there are no fees; a missing `fees` means we don't know. Showing "No fees" for the second would mislead.

**Decisions**

- Fee type is shown exactly as received. There is no label list and the text isn't reformatted, so a new type needs no code change. A type is only rejected when it is missing, not a string or blank (E22).
- No fees total. The Commission Quote API is the source of truth (doc 02, section 11); if a total is needed later, the vendor adds a field (S7 means that can't break anything first).
- Amounts are Australian dollars, formatted like total commission. `0` is allowed; negative isn't.

## 2. Data model

Changes in `src/features/commission-quote/model.ts`.

### `Fee` (new)

| Field    | Type   | Rules                                                                      | Example           |
| -------- | ------ | -------------------------------------------------------------------------- | ----------------- |
| `type`   | string | Required, not blank. **Not an enum**: any value is accepted and kept as is | `"ESTABLISHMENT"` |
| `amount` | number | Required, `0` or more. Dollars                                             | `120`             |

```ts
export const feeSchema = z.object({
  // Not an enum: new types must work without a code change (S5). Kept as sent, not trimmed.
  type: z.string().refine((type) => type.trim() !== '', 'must not be blank'),
  // Dollars.
  amount: z.number().nonnegative(),
})
```

### `CommissionQuote` (changed)

| Field          | Type            | Meaning                                                                             | Example   |
| -------------- | --------------- | ----------------------------------------------------------------------------------- | --------- |
| `fees` _(new)_ | `Fee[] \| null` | The fees, in the API's order. `[]` = no fees (S6). `null` = fees not available (S9) | see above |

```ts
// Missing and null both become null, so the browser and server see one "not available" value.
fees: z.array(feeSchema).nullable().default(null),
```

- **Missing and `null` are normalised to `null`** in the schema. The route forwards the parsed quote, so the browser always receives `fees: null` (never a missing field) and the UI handles one value, not two.
- **Unknown fields are dropped** (Zod's default for `z.object`), on the quote and on each fee (S7). Nothing new is ever forwarded to the browser without a deliberate change to the schema.
- Duplicate types are kept (S8); the schema doesn't check uniqueness.

## 3. User interface

`commission-quote-result.tsx` adds a **Fees** section under the existing rows, inside the same result panel:

| `quote.fees`     | What the user sees                                                         | Scenario   |
| ---------------- | -------------------------------------------------------------------------- | ---------- |
| One or more fees | Heading "Fees", then one row per fee in the API's order: type, then amount | S4, S5, S8 |
| `[]`             | Heading "Fees", then "No fees"                                             | S6         |
| `null`           | Heading "Fees", then "Fees aren't available for this quote."               | S9         |

- The fees are a `<dl>` (type as `<dt>`, amount as `<dd>`), matching the existing rows, under an `<h3>` "Fees" labelled with `aria-labelledby`. Rows use the array index as their React key, because types can repeat (S8) and the order is fixed.
- Amounts use the existing `formatCurrency()` (`120` → `$120.00`). No new formatter.
- Nothing changes in the form. It already clears the whole quote on any field change, fees included (S3*).

## 4. App route contract

No code change. The `201` body now includes `fees`:

```json
{
  "status": "success",
  "data": {
    "quoteId": "Q-MED-0001",
    "commissionRate": 0.015,
    "totalCommission": 3750,
    "fees": [
      { "type": "ESTABLISHMENT", "amount": 120 },
      { "type": "ADMIN", "amount": 30 }
    ]
  }
}
```

When fees aren't available, `"fees": null`. Every other status and body is as doc 02, section 4.

## 5. Third-party contract

The `201` body gains `fees: Fee[]`. The vendor says it will be on every response; we still accept it missing or `null` (S9). Nothing else changes.

## 6. Outcome mapping

### Hop 2 (changed rows)

| Situation                                         | Scenario  | Server log (`[commission-quote] Commission Quote API …`)                                                                                       | App route returns |
| ------------------------------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Quote with fees (`[]` included)                   | S1, S4–S8 | nothing                                                                                                                                        | `201`             |
| Quote without fees (missing or `null`)            | S9        | `console.warn`: `returned a quote without fees`                                                                                                | `201`             |
| `201` body is not JSON or not a `CommissionQuote` | E10*, E22 | `returned a 201 that is not a CommissionQuote (<path>: <message>; …)`, e.g. `(fees.1.amount: Invalid input: expected number, received string)` | `502` `fail`      |

_*Log detail (E10*, E22):_* the existing E10 log line gains the Zod issue paths and messages, so the failing entry and field can be found. Zod's messages name the expected and received types, never the values, so nothing the vendor sent ends up in the log.

### Hop 1

No code change. The browser action already checks a `success` reply against `commissionQuoteSchema`, so a quote with bad fees becomes the generic `fail` (E17*).

## 7. Configuration

No change.

## 8. Mock Commission Quote API

Data changes only, no change to `server.mjs`.

**Fixtures**

| Fixture                               | Change                                                                                        |
| ------------------------------------- | --------------------------------------------------------------------------------------------- |
| `quote-low/medium/high.json`          | Add `"fees": [{ "type": "ESTABLISHMENT", "amount": 120 }, { "type": "ADMIN", "amount": 30 }]` |
| `quote-no-fees.json` _(new)_          | `Q-NOFEES-0001`, `fees: []` (S6)                                                              |
| `quote-fees-unavailable.json` _(new)_ | `Q-NOFEEINFO-0001`, no `fees` field (S9)                                                      |
| `invalid-fees.json` _(new)_           | A quote whose second fee has `"amount": "thirty"` (E22)                                       |

**Scenarios (`scenarios.json`)**

| Change                                                                         | Why                                          |
| ------------------------------------------------------------------------------ | -------------------------------------------- |
| New first response: `loanAmount` = `14` → `201` `quote-no-fees.json`           | Show S6 on demand, like `13` forces an error |
| New second response: `loanAmount` = `15` → `201` `quote-fees-unavailable.json` | Show S9 on demand                            |
| New `errorPool` entry: `invalid-fees` → `201` `invalid-fees.json`              | E22 also comes up among the random errors    |

`14` and `15` still go through the random-error rule first, as any other request does. Checked by hand with `curl`, not tested (AGENTS.md).

## 9. Files

```
src/
├── app/page.e2e.ts                                   # changed: also checks the fees
├── app/api/commission-quotes/route.test.ts           # changed: fees pass through
└── features/commission-quote/
    ├── model.ts · model.test.ts                      # feeSchema, CommissionQuote.fees
    ├── generate-quote/
    │   ├── request-commission-quote.test.ts          # changed: fees cases
    │   ├── commission-quote-form.browser.test.tsx   # changed: fees cleared on change (S3*)
    │   └── commission-quote-result.tsx · .browser.test.tsx   # Fees section
    └── vendor/
        └── commission-quote-api-client.ts · .test.ts # S9 warning, issue paths in the E10 log
mock-api/commission-quote-api/
├── scenarios.json                                    # loanAmount 14 / 15, invalid-fees in the pool
└── fixtures/  quote-low|medium|high (+ fees), quote-no-fees, quote-fees-unavailable, invalid-fees
```

Other existing tests that build a `CommissionQuote` get `fees` added to their test data, so the types still check.

## 10. Tests

| Layer              | File                                       | Covers                                                                                                                                                                                                                                                                                                                                                                       | Scenarios         |
| ------------------ | ------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------- |
| Model              | `model.test.ts`                            | Accepts fees and keeps their order; accepts an unknown type and keeps it exactly (`" admin "` not trimmed); accepts `[]`, `amount: 0` and duplicate types; missing and `null` `fees` both become `null`; drops unknown fields on the quote and on a fee; rejects non-array `fees`, a non-object entry, missing/non-string/blank `type`, missing/non-number/negative `amount` | S4–S9, E10*, E22  |
| API client (hop 2) | `commission-quote-api-client.test.ts`      | A 201 with fees is returned without logging; a 201 without `fees` is returned with `fees: null` and logs the warning; a 201 with a bad fee returns `null` and logs the failing path (e.g. `fees.1.amount`)                                                                                                                                                                   | S4, S9, E10*, E22 |
| App route          | `route.test.ts`                            | The `201` body carries the client's `fees` unchanged, including `null`                                                                                                                                                                                                                                                                                                       | S4, S9            |
| Request (hop 1)    | `request-commission-quote.test.ts`         | A `success` with fees passes through; a `success` with bad fees → generic `fail`, logged                                                                                                                                                                                                                                                                                     | S4, E17*          |
| Result (browser)   | `commission-quote-result.browser.test.tsx` | Shows each fee's type and `$` amount in order; an unknown type as sent; both rows for a duplicate type; "No fees" for `[]`; "Fees aren't available for this quote." for `null`                                                                                                                                                                                               | S4–S6, S8, S9     |
| Form (browser)     | `commission-quote-form.browser.test.tsx`   | Existing "any field change clears the shown quote" test, with a quote that has fees: the fees disappear too                                                                                                                                                                                                                                                                  | S3*               |
| End to end         | `page.e2e.ts`                              | The existing happy path also checks `ESTABLISHMENT` `$120.00` and `ADMIN` `$30.00`                                                                                                                                                                                                                                                                                           | S1*               |

S7 on the client side is covered by the model test (unknown fields dropped); the route only forwards the parsed quote.

## 11. Out of scope

- A fees total, or any fee calculation of our own.
- Labels or reformatting for fee types.
- Currencies other than AUD.
- Showing new non-fee fields automatically.
- Any change to the request sent to the API.
