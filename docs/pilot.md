# Would a second funder change a supplier’s decision?

## First customer to test

A manufacturer that buys repeatedly from small parts suppliers, approves invoices in one accounts-payable system and already works with multiple finance providers. A useful first conversation is with the treasury or procurement lead responsible for keeping an important supplier delivering on time.

## The decision

Can a supplier cover payroll without spending the money reserved for the next order? Can two funders contribute without either seeing the other’s order? The following example uses fictional companies and cUSDCMock test units. It illustrates the tradeoff. No customer interviews or sales are claimed.

## The 8,000 payroll test

Alder Works has delivered the parts. The buyer has approved 10,000, payable in 30 days. Assume Alder has to find 8,000 this Friday. Each funder pays 98 now for a claim of 100 at maturity.

| Funding arrangement           | Cash available at close | Position against payroll | Alder’s remaining claim | Discount on face sold |
| ----------------------------- | ----------------------: | -----------------------: | ----------------------: | --------------------: |
| Wait for payment              |                       0 |              8,000 short |                  10,000 |                     0 |
| A buys 6,000                  |                   5,880 |              2,120 short |                   4,000 |                   120 |
| A buys 6,000 and B buys 3,000 |                   8,820 |                 820 left |                   1,000 |                   180 |

**B adds 2,940 of cash today.** Alder gives up another 3,000 of its future claim. If the buyer pays in full, that costs Alder an extra 60. The buyer still pays 10,000 once. A and B collect 6,000 and 3,000, including a gross spread of 120 and 60 respectively, before funding costs, fees or losses. The time to receive cash also depends on collecting orders, closing the batch and completing a withdrawal.

C asks to buy 2,000. Just 1,000 remains. An order must fit in full, so C gets no claim and owes no purchase amount. On a fresh invoice with the same first two purchases, a 1,000 order fits and costs C 980. C cannot learn the exact remaining capacity just from a rejection.

The sample puts 6,000 in each desk’s account to demonstrate the calculation. After the batch closes A can withdraw 120, B can withdraw 3,060 and C can withdraw 6,000, even if the buyer has yet to pay. That leaves 9,180 in unused deposits across the three desks. Each desk’s deposit is locked from request until close. The contract does not require three equal deposits. Gas and idle capital still cost the desks something.

[Reproduce the comparison with the integer model](../tests/benchmark.test.ts) using `node --test tests/benchmark.test.ts`.

## Why use encrypted computation here?

Marking the entire invoice as used after A would deny B a valid purchase. An open ledger could enforce the limit but reveal the orders. A central administrator could run a private ledger if every desk trusted it with the whole book. The strongest case for Headroom is a group willing to agree on rules and a buyer, yet unwilling to share individual positions with an operator or competitor. That willingness needs testing.

**Pricing hypothesis.** The prototype charges no platform fee. The 180 goes to the funders on full repayment. Test whether a manufacturer would pay a fixed subscription per supplier program for shared allocation and reconciliation. Compare it with the cost of the current process, including onboarding, exceptions, gas and funding delays. A buyer who already gets these benefits from a trusted agent has little reason to switch.

## Interview and pilot plan

Start with one buyer, two independent funders and three suppliers in the same industry. Ask about the most recent actual decision before showing a demo. Use ranges and fictional examples. Collect only consented, anonymous notes. Do not ask for invoices, wallet addresses, trade secrets or customer names.

| Interviewee  | Ask about an actual event                                                                                                     | Listen for evidence against the idea                                                                 |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Supplier     | “When did an approved invoice last leave you short before payday? How much could you raise, at what cost and by when?”        | One funder always covers the gap, or waiting costs less.                                             |
| Buyer        | “How do you spot an invoice already assigned to a funder? Who can commit the payment and who handles disputes?”               | Multiple registers, no permission to assign or no reconciliation burden.                             |
| Funder       | “When did you last limit a purchase? Which fields could a second desk or an operator see? How long could you lock the cash?”  | Full disclosure is already acceptable, or funding order and capital lock make the deal unattractive. |
| Budget owner | “What did the last exception cost your team? Who would pay to change the process, and what else would have to be integrated?” | No budget owner, no operational benefit or a cheaper existing alternative.                           |

Then replay ten synthetic payables under their current rules and under Headroom’s fixed order. Include a missed cutoff, a disputed invoice, a buyer shortfall and a duplicate registration. Compare time from approval to usable funds, fraction of funding gaps closed by B, discount paid per 100 sold, duration and amount of unused locked deposits, and minutes spent resolving exceptions. Count each case, including failures. Record whether each participant can explain who saw what.

**Decision after the exercise.** Continue toward a controlled pilot only if participants identify an actual partial-funding problem, a desk identifies a disclosure it cannot accept today, and the buyer can name a budget owner and a reliable invoice register. If any of those assumptions fail, report the finding and reconsider the proposed market. Real funds require the separate [production checks](readiness.md).
