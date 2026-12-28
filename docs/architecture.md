# Accounting and access

See [recorded test results](../submission/Evidence.md), [cost and operational checks](readiness.md) and [the proposed supplier pilot](pilot.md).

## Lifecycle

A Registry belongs to the deploying buyer. Each high-entropy buyer register key maps once to a vault, including after cancellation. Changing the supplier or display label cannot reopen the key. One registry per program is a trust boundary. A dishonest buyer can create a different key, use another registry or finance elsewhere. No document, customer name or invoice-number hash is needed on chain.

The vault binds five distinct nonzero addresses, cUSDCMock, time limits and order A, B, C. The buyer proposes one encrypted lot count to the final vault. The supplier checks a separate output and confirms its exact handle. Either party can cancel before any request. Late proposals and confirmations fail. Desks can withdraw unused deposits before locking a request. All three orders or a reached cutoff permit any caller to process the entire batch atomically. A failed transaction rolls back all three decisions, so a later caller can retry. Missing orders use zero. The supplier only receives the final aggregate. One fill is the requested face or zero.

At maturity anyone may call settle. The same encrypted predicate controls the buyer debit, recipient credits and durable paid bit. If the buyer never pays, claims remain unfunded. A short deposit can be topped up or withdrawn. Surplus stays with the buyer. Future rights never count as cash. The app distinguishes processing from a decrypted outcome and withdrawal from wallet receipt. A holder can recover only its own funds. Direct, uncredited transfers remain excess with no sweep power. Never send a direct transfer.

## Permission table

| Value                                                                 | Buyer               | Supplier                             | Each desk                | Stranger |
| --------------------------------------------------------------------- | ------------------- | ------------------------------------ | ------------------------ | -------- |
| Face                                                                  | Own approved output | Separate version before confirmation | Hidden                   | Hidden   |
| Request, quote, debit, claim                                          | Hidden              | Hidden                               | Own only                 | Hidden   |
| Advance and retained claim                                            | Hidden              | After close                          | Hidden                   | Hidden   |
| Paid indicator                                                        | Yes                 | Yes                                  | Own credited amount only | Hidden   |
| Cash, deposits, withdrawals                                           | Own                 | Own                                  | Own                      | Hidden   |
| Participants, priority, dates, ciphertext handles, actions and timing | Public              | Public                               | Public                   | Public   |

FHE.fromExternal verifies inputs, and a consumed-handle map prevents reuse across methods. Empty proofs are rejected. Every stored derived handle gets persistent contract permission. Own outputs also get the appropriate participant grant. The token gets transient access for the pull or withdrawal. Token transfer handles follow its own sender and receiver rules. Historical permissions are durable. Hiding amounts discards app state and does not revoke previously granted access. The app uses a five-minute view session and in-memory SDK credentials. A browser profile can still retain its own extension history. The public view invokes no private decrypt. The only persisted transaction state in the app is a pending hash.

## Arithmetic

The verified token has six decimals. One face lot costs 98,000,000 base units and repays 100,000,000. Only the number of lots uses euint32. The vault widens before multiplying. The largest possible 32-bit request multiplied by 100,000,000 is 429,496,729,500,000,000, below 2^59. Invalid proposals above 10,000 lots become zero. Zero cannot create claims or a successful payment. Approved face is at most 10^12. Total assigned and total advances are bounded by that face. Each deposit compares the requested euint64 against remaining lifetime capacity before calling the token, so even a maximal input cannot wrap. Each depositor is capped at 10^13 raw units. Four depositors together stay below 4 × 10^13 plus any external unsolicited token transfers. A holder can withdraw at most its deposits plus one face. All internal monetary results fit euint64. The vault trusts the allowlisted asset to return actual movement in the range zero through the instructed amount.

Each acceptance mask includes a positive request, enough remaining face and enough cash for the quote. Subtraction uses the selected amount. Repayment uses a selected debit and selected individual credits. The model checks conservation, advance equality, backing, one-time repayment and all-or-zero rights after each transition. The contract test reads authorized statements and separately checks token balances, excess, failed transfers and callbacks.

## Disclosure and operating risk

A refused request, known pricing and one’s own participation can reveal bounds. A small cohort may collude. A supplier knows aggregate assigned face. A payer knows whether it funded the obligation. Public account links, transaction timing, repeated attempts, expiry, wrappers and withdrawals may identify activity. There is no anonymity guarantee. The example discloses identical sample deposits by design. The associated public wrapper inventory and a desk’s confidential deposit are different quantities. Operator rights, sponsor proxy upgrades, RPC availability, relayer and KMS availability, gas and changing HCU caps are risks. A stale read should be refreshed before acting. Large event histories may exceed public RPC log limits.

Before any real deployment, obtain independent Solidity and privacy reviews, verify operating limits and token implementations, strengthen signer custody and monitoring, add production-grade indexing and recovery, and establish buyer identity, underwriting, legal assignment and default handling. This project does not provide those services.
