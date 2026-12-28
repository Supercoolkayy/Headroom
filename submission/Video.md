# Can Alder make payroll?

[Watch the three-minute film](https://headroom-bnb.netlify.app/walkthrough.mp4) · [Follow the captions](Captions.md) · [Try it yourself](https://headroom-bnb.netlify.app/#/judges)

Alder has delivered the parts. Payroll is Friday, and the customer pays next month. One funder leaves the business 2,120 short. A second can cover payroll. The question is how to let both buy part of the same invoice without disclosing their positions to each other or selling too much.

| Time | What to check                                                                                                                                                                                                                           |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0:00 | Switch between one funder and two. Compare the cash left after payroll with the cost of selling a second share.                                                                                                                         |
| 0:21 | The [Privacy Lab](https://headroom-bnb.netlify.app/#/privacy-lab) reads the permissions for three BNB testnet invoices. The signed captures show the supplier and Desk C asking for the same advance. The supplier's amount is covered. |
| 0:45 | In the sample, the supplier checks the buyer's 10,000 approval, the priority order and the price of 98 per 100.                                                                                                                         |
| 1:02 | Two purchases of 6,000 and 3,000 give Alder 8,820 today. The second adds 2,940 for another 60 of discount.                                                                                                                              |
| 1:22 | Desk C asks for 2,000. Only 1,000 remains. Its whole deposit stays available.                                                                                                                                                           |
| 1:49 | Open the [public record](https://headroom-bnb.netlify.app/#/testnet/public/0x9B3aa8a3324860F97334844c5278C0426A3f6347). A receipt shows an action. Only an entitled reader can check a private amount.                                  |
| 1:59 | The first payment is 100 short. Top up, split and try again. A second split adds zero. Alder's total after payment is 9,820.                                                                                                            |
| 2:27 | Try a fresh invoice with a final order of 1,000. It fits and costs 980.                                                                                                                                                                 |
| 2:37 | Review the limits. Public activity can provide clues. The buyer must register each payable honestly and still pay it.                                                                                                                   |
| 2:47 | Open the walkthrough and run the checks on your own. No wallet is needed.                                                                                                                                                               |

## How it was made

The video uses 33 screen captures from Chrome, 21 timed captions and a synthetic English voice generated with Sound. The interactive case uses fictional amounts. The lab and transaction screens read BNB Smart Chain testnet. The [signed evidence](../evidence/browser-wallet.json) comes from a separate run with disposable accounts. Cuts omit waiting time. The film makes no claim about live response times.

## Rebuild the sequence

From the project root, with dependencies installed and Chrome available on Windows, run these commands in PowerShell.

```powershell
pnpm build
pnpm record --capture-only
pnpm record --encode-only
```

Capture needs public BSC testnet access and stops if the permissions or reference checks fail. Encoding without narration writes a silent review copy under `cache/pitch` and leaves the published recording intact.

To use a new voice track, record the [cue sheet](../scripts/cues.json) to a 180-second WAV. Set `HEADROOM_NARRATION` to its local path. The raw narration takes are excluded from the repository. Run `pnpm record --encode-only --replace` followed by `pnpm build` to update the movie, caption track and release files. The published MP4 includes narration and visible captions for direct playback.
