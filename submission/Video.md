# Three-minute pitch and shot list

The homepage watch button plays a silent, captioned 180-second walkthrough. It begins on the supplier statement at `/#/demo`, with the sample label visible. At 1:36 it shows the [captured denial](../evidence/browser-denial.png) from a real signed browser check. At 1:43 it opens [the first vault’s public activity](https://headroom-bnb.netlify.app/#/testnet/public/0x9B3aa8a3324860F97334844c5278C0426A3f6347) before returning to the sample. No wallet connection is required to watch.

[Watch the published pitch](https://headroom-bnb.netlify.app/walkthrough.mp4) or [check the vault transactions on BscScan](https://testnet.bscscan.com/address/0x9B3aa8a3324860F97334844c5278C0426A3f6347). The public record shows transaction activity. The [signed browser test](../evidence/browser-wallet.json) documents which wallets could read private results.

| Clock     | Screen action                                                                                                        | Narration                                                                                                                                                                    |
| --------- | -------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00–0:15 | Supplier statement, then the funding guide                                                                           | Two funders can finance the same invoice without seeing each other’s positions. How can the third be stopped from buying more than remains?                                  |
| 0:15–0:40 | Replay from approval. Show the buyer-approved face, supplier review and desk terms.                                  | Fenwick approves 100 lots. Alder checks the amount, the three desks and the dates before funding opens. A desk pays 98 per 100 of face. Every request locks its own deposit. |
| 0:40–1:15 | Show each purchase review, run the batch and return to Alder.                                                        | Desk A requests 6,000 of face. B asks for another 3,000. Both fit and are backed. The supplier sees 8,820 of cash, 180 financing cost and 1,000 due if the buyer pays.       |
| 1:15–1:50 | Open Cedar, then the public view. Show Chrome’s denied read on the testnet comparison and the vault’s receipt links. | Cedar requested 2,000 and kept its deposit. Only the buyer could read the private comparison result. The public can follow invoice events without seeing allocations.        |
| 1:50–2:25 | Withdraw the advance. Fund one buyer repayment. Repeat and inspect the supplier.                                     | Repayment needs 10,000. A shortfall leaves the funds available. Once fully funded, A gets 6,000, B gets 3,000, C gets zero and Alder gets 1,000. Repeating cannot pay twice. |
| 2:25–2:45 | Exact-fit control and the evidence index                                                                             | Change only Cedar’s order to 1,000 on a fresh deal. Its purchase now costs 980. Run the model and compare the contract tests.                                                |
| 2:45–3:00 | Public record and rerun controls                                                                                     | The chain exposes addresses, timing and public wraps. The buyer must register the payable honestly and fund repayment. Choose Replay from approval to test it yourself.      |

## Rebuild the walkthrough

Run these commands from the project root in PowerShell.

```powershell
pnpm build
pnpm record
pnpm build
```

The first build supplies the current screens. The recorder uses local Chrome on Windows to capture 22 stills at 1920 × 1080 and assemble them with burned-in captions. It refreshes [the caption timings](Captions.md), the tracked [web copy](../public/walkthrough.mp4) and a local copy at `submission/Headroom.mp4`. The final build includes the updated web copy in `dist/`. Open the homepage and play the result before sharing it.
