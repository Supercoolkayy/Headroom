# Before real invoices

**Current boundary.** Headroom handles fictional invoices on BNB Smart Chain testnet, chain 97. The registry restricts deployment to the local development chain or chain 97 with the configured cUSDCMock address. A mainnet rollout would require reviewed contract changes, new addresses and fresh verification. There is no switch in the app to activate real funds.

## Capacity measured so far

One vault serves one buyer, one supplier and exactly three funding desks. Each desk can submit once. Closing examines A, B and C in that order even if C submitted first. The allocation is atomic. Anyone can submit the close after all three requests or at the cutoff. A missing order has zero size. A failed close rolls back the batch and can be retried.

The [recorded receipts](../evidence/readback.json) cover the initial program setup and three invoices. Each invoice total includes vault creation, approvals, revocations, a repeated settlement attempt and the fixture’s withdrawals. These are actual testnet measurements for the scripted cases. A different sequence may use a different number of transactions.

| Scope                               | Confirmed transactions |       Gas used | Test gas fee in tBNB |
| ----------------------------------- | ---------------------: | -------------: | -------------------: |
| Setup, fixture and comparison probe |                     22 |      5,991,777 |         0.0005991777 |
| Oversized last order                |                     27 |     15,506,745 |         0.0015506745 |
| Exact fit                           |                     27 |     15,489,677 |         0.0015489677 |
| Short payment, top-up and retry     |                     31 |     17,575,121 |         0.0017575121 |
| **Total**                           |                **107** | **54,563,320** |     **0.0054563320** |

Run `node --test tests/benchmark.test.ts` to recompute the totals offline. Run `pnpm compile` followed by `pnpm readback` to verify the receipts against the network. Each of the three testnet batch closes used 1,489,211 gas. The extra shortfall steps used four more transactions than the reference case. Gas on a test chain does not establish commercial viability.

The [local FHEVM test](../test/Vault.ts) also reports homomorphic computation units (HCU) and the depth of the longest dependent computation. Local cleartext host measurements differ from testnet gas.

| Operation   | Local HCU | Local depth |
| ----------- | --------: | ----------: |
| Deposit     | 1,276,224 |     735,032 |
| Batch close | 3,183,064 |   1,248,000 |
| Settlement  | 2,076,258 |     419,000 |
| Withdrawal  | 1,248,000 |     502,000 |

[Local measurements](../evidence/local-cost.json) come from the reference flow. The test uses limits of 20,000,000 HCU and 5,000,000 depth. These are test assertions. Confirm the actual chain limits for any new release. The [browser run](../evidence/browser-wallet.json) took roughly 8–12 seconds for the three observed role reads. Three observations cannot predict performance under load.

**Scaling experiment.** Keep the deployed three-desk contract unchanged. For a separate local prototype compare 3, 5 and 8 desks using the same lot size, asset and ordering rules. Measure all-filled, all-refused, missing-last and insufficient-deposit books. Record gas, HCU, dependency depth, elapsed confirmation and decryption time, then check payouts and permissions against the model. A later desk depends on the amount remaining after earlier ones, so dividing a limit by the three-desk result cannot give a safe desk count. No larger batch has been benchmarked. If a larger batch cannot complete atomically within limits, keep three desks until a resumable design has demonstrated progress after a caller goes offline, no duplicate application and no intermediate disclosure.

## What can go wrong

| Situation                           | Existing behavior                                                                                                                                                                                                 | Before a pilot with real funds                                                                                                                                                                                                       |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Repeated invoice                    | A stable buyer key can create just one vault within this registry. Cancellation does not free that key. A dishonest buyer could re-key a payable or arrange financing elsewhere.                                  | Tie one high-entropy key to the approved payable in the buyer’s system. Reconcile amendments, credit notes, other liens and assignment records before admitting the invoice. Test duplicate and cancellation retries across systems. |
| Incorrect amount or counterparty    | The supplier confirms the encrypted face reference. Neither contract authenticates a delivery or establishes legal ownership.                                                                                     | Verify the parties, invoice, delivery and authority to assign. Require documented approval of payee, asset, dates, funder priority and amount. Use synthetic data until these controls exist.                                        |
| Dispute                             | Buyer or supplier can cancel before any order. Once a desk submits, neither party can cancel the sale unilaterally.                                                                                               | Agree on evidence, escalation contacts and responsibility for returns or fraud before funding. Test a disputed invoice with the buyer’s operations team and a qualified adviser.                                                     |
| Partial or late buyer payment       | No recipient gets repayment credit until the full face is available at or after maturity. The buyer can top up or withdraw its own unallocated credit. A retry after successful allocation adds no second credit. | Assign responsibility for detecting underpayment through authorized statements. Reconcile a top-up and keep an exception open until every credit matches. Never treat a mined event as proof of payment.                             |
| Buyer never pays                    | No cash backs the unpaid claims. Funders bear the risk on their purchases. The supplier’s retained claim remains unpaid. Previously withdrawn advances stay withdrawn.                                            | Define underwriting, limits, recourse, servicing, collection and loss allocation before funding. Document what happens on insolvency. No automated collection or guarantee exists here.                                              |
| Pricing or priority is unacceptable | One lot costs 98 for 100 of face, regardless of time or risk. A always has priority. The 2% discount is measured on face sold.                                                                                    | Test willingness to accept these terms. A later configurable price would need both parties’ approval before opening, a fixed integer scale, updated arithmetic bounds, new tests and review.                                         |

## Operational acceptance checks

The following work remains open before real funds. Each check needs an owner and recorded evidence.

1. **Contracts and asset.** Obtain independent contract and privacy reviews. Recheck the asset’s decimals, transfer semantics, initialization, upgrade authority and operator expiry. Publish matching explorer source. Reconcile runtime code, including immutable values, with the approval record.
2. **Wallet permissions.** Use separate test identities to exercise expiry, account switching and loss of a device. Confirm a fresh signature is required after the read permit expires. The UI hide timer, a token operator’s expiry and an SDK permit’s expiry are different. Previously issued on-chain access grants persist.
3. **Availability.** Rehearse RPC, relayer and decryption outages. Keep private amounts unavailable until a fresh authorized read succeeds. Verify signed statements against known test results after recovery. Record response times and failures without collecting private values.
4. **Recovery.** Maintain a durable index of successful receipts and block hashes. On uncertain submission, inspect the pending hash, sender and nonce before authorizing a retry. Simulate a reorganization and confirm the index rolls back orphaned records. Alert on overdue public actions without inferring payment from activity.
5. **Reconciliation.** Compare the exact settlement, retry and withdrawal blocks with role-authorized reads. Keep a separate statement of current balances. The signed replay in `scripts/reconcile.ts` pins the three fixtures to the final withdrawal block selected from the manifest and checks its block hash against an archive RPC. A missing archive block stops replay. Never replace it with today’s balance.

For the role-by-role access rules and numeric bounds see [Accounting and access](architecture.md). For the synthetic pilot and commercial assumptions see [Would a second funder change the decision?](pilot.md).
