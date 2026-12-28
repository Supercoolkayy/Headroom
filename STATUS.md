# Headroom · Submitted to the BNB Privacy Hackathon

[Headroom on HackQuest](https://www.hackquest.io/projects/Headroom) confirms submission to the BNB Privacy Hackathon. The selected track was **Zama — Confidential Onchain Finance**. [Public app](https://headroom-bnb.netlify.app/) · [Video](https://headroom-bnb.netlify.app/walkthrough.mp4) · [X thread](https://x.com/supercoolkay4/status/2137235985784345086) · [Judge checklist](submission/Checklist.md)

**Reproduce without a wallet.** With Node 24.24.0 and pnpm 11.25.0, run `pnpm install --frozen-lockfile`, then `pnpm permissions` to read the published permission matrix. Use `pnpm compile` followed by `pnpm readback` for receipts and bytecode. Run `pnpm build` and `pnpm preview` for the local app. No deployment or funding is required.

**What was checked.** The original three testnet invoices cover 107 confirmed receipts, 56 vault events, 630 permission checks and 15 signed statements. A separate supplier run covered another 24 receipts and 238 permission checks. The [evidence index](submission/Evidence.md) separates publicly reproducible checks from signed results and local tests.

**Try it.** [Cover payroll with two desks](https://headroom-bnb.netlify.app/#/judges), [check the permission matrix](https://headroom-bnb.netlify.app/#/privacy-lab) or [compare two numbers with a test wallet](https://headroom-bnb.netlify.app/#/testnet/compare). The last option needs test gas. A separate [comparison transaction](https://testnet.bscscan.com/tx/0x0d4eb9dd01cd521ff1969e31ad4552cf6310e1b5459cf4e7b0925137c8505c8c) and signed read exercised the visitor flow.

**Verification and open work.** [Sourcify](docs/verification.md) matched the registry, comparison contract and all three published vaults exactly. BscScan source verification and a timed read-permit expiry check remain open. See the [production plan](docs/readiness.md). The prototype is unaudited, uses test assets and has no guarantee of repayment. Changes to this repository and the public website ship separately.
