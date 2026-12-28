# Headroom

**Payroll is Friday. The customer pays next month.**

Alder Works has shipped the parts. Its buyer has approved the invoice for 10,000, but the supplier needs 8,000 this week for wages. The first funder can advance 5,880. That still leaves a 2,120 gap.

A second funder could advance 2,940. Together they cover payroll, with 820 to spare. Both funders need to trust the same invoice limit. Neither wants to show a competitor how much it is buying.

Headroom gives them one buyer-approved invoice to finance. Zama’s fully homomorphic encryption lets a contract compare each request with the amount left and the cash deposited by that funder while keeping the figures encrypted. A, B and C agree on priority before funding opens.

A buys 6,000 of the invoice and B buys 3,000. C asks for 2,000 when only 1,000 remains. The order must fit in full. C pays nothing toward the invoice and can withdraw its unused deposit after the batch closes. On a fresh invoice, a 1,000 request fits exactly and costs 980.

The buyer still pays 10,000 once. On full payment A and B collect their shares and Alder receives the remaining 1,000. Alder’s total proceeds are 9,820. The financing cost is 180, including 60 for the extra cash from B. Headroom takes no fee.

## What the contract can promise

It limits purchases within a single registered payable. A buyer must check the invoice, use one consistent register key and pay in full. Headroom cannot detect financing elsewhere, verify a delivery or guarantee repayment. Addresses, timing and token wrapping remain visible and can reveal clues.

Alder and its payroll are fictional. The deployment uses cUSDCMock on BNB Smart Chain testnet. [Explore the scenarios](https://headroom-bnb.netlify.app/#/judges), [check the public permissions](https://headroom-bnb.netlify.app/#/privacy-lab) or [inspect the signed test results](Evidence.md).

Our proposed first customer is a manufacturer whose smaller suppliers already work with multiple funders. The [pilot plan](../docs/pilot.md) sets out how we would test demand and who might pay for the service.
