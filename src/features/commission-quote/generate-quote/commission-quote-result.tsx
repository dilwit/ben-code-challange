import { formatCurrency, formatPercent } from '@/shared/lib/format'
import type { CommissionQuote, Fee } from '../model'

// The generated quote (doc 02, section 3): quote ID, commission rate (1.50%) and
// total commission ($3,750.00), then its fees (doc 03, section 3).

export default function CommissionQuoteResult({ quote }: { quote: CommissionQuote }) {
  return (
    <section
      aria-labelledby="commission-quote-result-heading"
      className="mt-8 rounded-lg border border-slate-200 bg-white p-5 shadow-sm"
    >
      <h2 id="commission-quote-result-heading" className="text-lg font-semibold">
        Commission quote
      </h2>
      <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
        <dt className="text-slate-600">Quote ID</dt>
        <dd className="font-mono">{quote.quoteId}</dd>
        <dt className="text-slate-600">Commission rate</dt>
        <dd>{formatPercent(quote.commissionRate)}</dd>
        <dt className="text-slate-600">Total commission</dt>
        <dd className="font-semibold">{formatCurrency(quote.totalCommission)}</dd>
      </dl>
      <Fees fees={quote.fees} />
    </section>
  )
}

/** `null` = not available (S9), `[]` = no fees (S6), otherwise one row per fee in API order. */
function Fees({ fees }: { fees: Fee[] | null }) {
  return (
    <>
      <h3 id="commission-quote-fees-heading" className="mt-5 text-base font-semibold">
        Fees
      </h3>
      {fees === null ? (
        <p className="mt-2 text-sm text-slate-600">Fees aren&apos;t available for this quote.</p>
      ) : fees.length === 0 ? (
        <p className="mt-2 text-sm text-slate-600">No fees</p>
      ) : (
        <dl
          aria-labelledby="commission-quote-fees-heading"
          className="mt-2 grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm"
        >
          {fees.map((fee, index) => (
            // Types can repeat (S8) and the order is fixed, so the index is the key.
            <div key={index} className="contents">
              {/* Shown exactly as the API sends it (S5). */}
              <dt className="font-mono text-slate-600">{fee.type}</dt>
              <dd>{formatCurrency(fee.amount)}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  )
}
