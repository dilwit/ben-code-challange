import { describe, expect, it } from 'vitest'
import { render } from 'vitest-browser-react'
import type { CommissionQuote, Fee } from '../model'
import CommissionQuoteResult from './commission-quote-result'

const fees = [
  { type: 'ESTABLISHMENT', amount: 120 },
  { type: 'ADMIN', amount: 30 },
]
const quote = { quoteId: 'Q-MED-0001', commissionRate: 0.015, totalCommission: 3750, fees }

const renderResult = (overrides: Partial<CommissionQuote> = {}) =>
  render(<CommissionQuoteResult quote={{ ...quote, ...overrides }} />)

/** Each fee row as "TYPE $amount", in the order shown. */
function feeRows(screen: Awaited<ReturnType<typeof renderResult>>): string[] {
  const list = screen.container.querySelector('dl[aria-labelledby="commission-quote-fees-heading"]')
  return [...(list?.querySelectorAll('dt') ?? [])].map(
    (dt) => `${dt.textContent} ${dt.nextElementSibling?.textContent}`,
  )
}

describe('CommissionQuoteResult', () => {
  it('shows the quote ID, formatted commission rate and formatted total commission (S1)', async () => {
    const screen = await renderResult()

    await expect.element(screen.getByRole('heading', { name: 'Commission quote' })).toBeVisible()
    await expect.element(screen.getByText('Q-MED-0001')).toBeVisible()
    await expect.element(screen.getByText('1.50%')).toBeVisible()
    await expect.element(screen.getByText('$3,750.00')).toBeVisible()
  })

  it('shows each fee type and formatted amount, in the order the API sent them (S4)', async () => {
    const screen = await renderResult()

    await expect.element(screen.getByRole('heading', { name: 'Fees' })).toBeVisible()
    expect(feeRows(screen)).toEqual(['ESTABLISHMENT $120.00', 'ADMIN $30.00'])
  })

  it('shows an unknown fee type exactly as sent (S5)', async () => {
    const screen = await renderResult({ fees: [{ type: 'BROKER_REVIEW', amount: 45.5 }] })
    expect(feeRows(screen)).toEqual(['BROKER_REVIEW $45.50'])
  })

  it('shows both rows when a type appears twice (S8)', async () => {
    const duplicates: Fee[] = [
      { type: 'ADMIN', amount: 30 },
      { type: 'ADMIN', amount: 0 },
    ]
    const screen = await renderResult({ fees: duplicates })
    expect(feeRows(screen)).toEqual(['ADMIN $30.00', 'ADMIN $0.00'])
  })

  it('shows "No fees" when the list is empty (S6)', async () => {
    const screen = await renderResult({ fees: [] })

    await expect.element(screen.getByRole('heading', { name: 'Fees' })).toBeVisible()
    await expect.element(screen.getByText('No fees')).toBeVisible()
    expect(screen.getByText("Fees aren't available for this quote.").query()).toBeNull()
  })

  it('says the fees are not available when fees is null (S9)', async () => {
    const screen = await renderResult({ fees: null })

    await expect.element(screen.getByRole('heading', { name: 'Fees' })).toBeVisible()
    await expect.element(screen.getByText("Fees aren't available for this quote.")).toBeVisible()
    expect(screen.getByText('No fees').query()).toBeNull()
  })
})
