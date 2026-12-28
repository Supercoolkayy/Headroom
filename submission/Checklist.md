# Headroom · Judge checklist

**Submitted.** [HackQuest](https://www.hackquest.io/projects/Headroom) confirmed Headroom’s submission to the [BNB Privacy Hackathon](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon). The selected track was [Zama — Confidential Onchain Finance](https://www.zama.org/post/zama-developer-program-mainnet-season-6-build-confidential-finance-on-bnb-chain).

## Four submitted links

- [x] [Source and setup instructions](https://github.com/Supercoolkayy/Headroom)
- [x] [Live web app](https://headroom-bnb.netlify.app/)
- [x] [Six-part X thread](https://x.com/supercoolkay4/status/2137235985784345086)
- [x] [Three-minute pitch](https://headroom-bnb.netlify.app/walkthrough.mp4)

## Five things to try

Start at [the walkthrough](https://headroom-bnb.netlify.app/#/judges). The example is synthetic. The permission check and the public transaction records read BNB Smart Chain testnet data. Neither requires connecting a wallet.

| Criterion                | Check                                                                                                                                              | Expected result                                                                                                                                                       |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Use case                 | Compare one desk and two in the [payroll example](../docs/pilot.md).                                                                               | Adding B makes 2,940 more available today for a further 60 discount if paid in full.                                                                                  |
| Confidentiality design   | Open the [Privacy Lab](https://headroom-bnb.netlify.app/#/privacy-lab) and inspect the supplier advance.                                           | The supplier and vault have permission. The buyer and desks do not. No amount is displayed by the permission check.                                                   |
| End-to-end functionality | Compare the [shortfall](Evidence.md#funded-chain-97-demonstration) transactions with the [signed reconciliation](../evidence/reconciliation.json). | A transaction can succeed while a credit is zero. The short payment credited nobody. After the top-up, repeating settlement left credits unchanged.                   |
| User experience          | In the [guided example](https://headroom-bnb.netlify.app/#/demo) open Desk C, compare with the public view, then try the exact-fit case.           | C keeps its deposit when 2,000 does not fit. On the fresh invoice, 1,000 fits at a cost of 980. The public screen hides both results.                                 |
| Mainnet readiness        | Run `pnpm model` and `pnpm test`. Review the [costs and production checks](../docs/readiness.md) and [role tests](../test/Vault.ts).               | The model checks cash conservation, funding limits and one-time allocation. Contract tests exercise recovery, permissions and an incomplete batch with missing desks. |

## Verification log

- [x] Checked [five exact source matches on Sourcify](../docs/verification.md), including creation and deployed bytecode.
- [x] Compared [two signed reads of the same advance](Evidence.md#same-advance-two-readers) and checked the [visitor comparison](Evidence.md#visitor-comparison) with a disposable wallet.

- [x] Verified authorized reads and a denied comparison read on BSC testnet. See the [browser record](../evidence/browser-wallet.json).
- [x] Verified the signed-out release links, public timelines and hosted desktop and mobile layouts for the original submission.
- [x] Checked account changes, reset after refresh and denial for a new account using the [hosted test provider](../scripts/hosted-access.ts).
- [x] Exercised the hosted supplier flow with a separately controlled browser-extension wallet. See the [fourth invoice](Evidence.md#fourth-invoice).
- [x] Saved the logo and three gallery images. Submitted the four links to the Zama track.
- [ ] Independently observe a real read permit expire and require a new signature. Hiding a statement or refreshing a page does not test permit expiry.
- [ ] Verify publication of the contract source on BscScan. The bytecode comparison in `pnpm readback` is a separate check.
