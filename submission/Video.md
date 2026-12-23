# Three-minute pitch and shot list

The homepage watch button plays a silent, captioned 180-second walkthrough. It begins on the supplier statement at `/#/demo`, with the sample label visible. At 1:36 the testnet workspace at `/#/testnet` shows the local permission tests and BSC simulation for fourteen seconds. No wallet connection is required to watch.

Before submitting, replace those two evidence shots with a signed denial and the matching explorer record once a funded deployment exists. Keep wallet prompts, private browser history and unrelated accounts out of the recording.

| Clock     | Screen action                                                                                            | Narration                                                                                                                                                                                                                     |
| --------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:15 | Supplier statement, then the funding guide                                                               | Two funders can finance the same invoice without seeing each other’s positions. How can the third be stopped from buying more than remains?                                                                                   |
| 0:15–0:40 | Replay from approval. Show the buyer-approved face, supplier review and desk terms.                      | Fenwick approves 100 lots. Alder checks the amount, the three desks and the dates before funding opens. A desk pays 98 per 100 of face. Every request locks its own deposit.                                                  |
| 0:40–1:15 | Show each purchase review, run the batch and return to Alder.                                            | Desk A requests 6,000 of face. B asks for another 3,000. Both fit and are backed. The supplier sees 8,820 of cash, 180 financing cost and 1,000 due if the buyer pays.                                                        |
| 1:15–1:50 | Open Cedar, then public activity. For the live version record the denied read and same vault on BscScan. | Cedar requested 2,000. It sees zero allocation and an intact deposit. The public sees a processed batch. The access test attempts the protected read from another wallet. Explain whether this evidence is local or on chain. |
| 1:50–2:25 | Withdraw the advance. Fund one buyer repayment. Repeat and inspect the supplier.                         | Repayment needs 10,000. A shortfall leaves the funds available. Once fully funded, A gets 6,000, B gets 3,000, C gets zero and Alder gets 1,000. Repeating cannot pay twice.                                                  |
| 2:25–2:45 | Exact-fit control and the evidence index                                                                 | Change only Cedar’s order to 1,000 on a fresh deal. Its purchase now costs 980. Run the model and compare the contract tests.                                                                                                 |
| 2:45–3:00 | Public record and rerun controls                                                                         | The chain exposes addresses, timing and public wraps. The buyer must register the payable honestly and fund repayment. Choose Replay from approval to test it yourself.                                                       |

## Rebuild the walkthrough

Run these commands from the project root in PowerShell.

```powershell
pnpm build
pnpm record
pnpm build
```

The first build supplies the current screens. The recorder uses local Chrome on Windows to capture 22 stills at 1920 × 1080 and assemble them with burned-in captions. It refreshes [the caption timings](Captions.md), the tracked [web copy](../public/walkthrough.mp4) and the Git-ignored [submission copy](Headroom.mp4). The final build includes the updated web copy in `dist/`. Open the homepage and play the result before sharing it.
