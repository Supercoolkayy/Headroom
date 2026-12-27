# Judge checklist

Deadline confirmed against [HackQuest](https://www.hackquest.io/hackathons/BNB-Privacy-Hackathon) and the [Zama track](https://www.zama.org/post/zama-developer-program-mainnet-season-6-build-confidential-finance-on-bnb-chain). Submit before 15 January 2027, 23:59 UTC, 17:59 in Saskatoon.

## Four public links

- [x] [Public codebase](https://github.com/Supercoolkayy/Headroom). A signed-out clone verified the [published release](https://github.com/Supercoolkayy/Headroom/commit/f8b53341d4235a51cd8af816081d46e2eb534659), all five original commits and 147 tracked files.
- [x] [Hosted app](https://headroom-bnb.netlify.app/) and [testnet workspace](https://headroom-bnb.netlify.app/#/testnet). Signed-out desktop and mobile browser checks passed.
- [x] [Published X thread](https://x.com/supercoolkay4/status/2137235985784345086). All [six posts](Thread.md) were visible signed out. The final post links to the guided demo, pitch video and repository.
- [x] [Public three-minute video](https://headroom-bnb.netlify.app/walkthrough.mp4). The served MP4 matches the [checked-in video](../public/walkthrough.mp4).

## Five criteria

| Criterion              | What to inspect                                                                                                                                                                                                                                                                                                                       |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Use case               | Switch between Alder’s residual and Cedar’s unused funding, then try the exact-fit order.                                                                                                                                                                                                                                             |
| Confidentiality design | Review the [signed browser check](../evidence/browser-wallet.json) and [denial](../evidence/browser-denial.png). Run the pairwise historical permission test in `test/Vault.ts`.                                                                                                                                                      |
| Functionality          | Compare the [reference](https://testnet.bscscan.com/address/0x9B3aa8a3324860F97334844c5278C0426A3f6347), [exact fit](https://testnet.bscscan.com/address/0x518D74B742a9850C60dE7a0335422a91E1834525) and [short payment](https://testnet.bscscan.com/address/0x5f0284f03daAa5204C400A9c55Ab2BadEE7241c1) vaults with `pnpm readback`. |
| User experience        | Open the first record without connecting. Compare the authorized statements and the 360 px layout under `pnpm browser:wallet` with the original disposable accounts.                                                                                                                                                                  |
| Mainnet readiness      | Inspect the [operating assumptions](../docs/architecture.md), reentrancy and partial transfer tests, deadlines, arithmetic bounds and HCU results. The prototype has no audit or credit guarantees.                                                                                                                                   |

## Final gate

- [x] Verify the authorized read and another wallet’s denial on BSC testnet.
- [x] Record a three-minute video and inspect the captured live evidence.
- [x] Check hosted access with a fresh, unassigned test wallet. Account change, mobile layout and refresh passed with an injected test provider.
- [ ] Publish contract source on the explorer if authorized. Independent bytecode checks do not publish source.
- [x] Check all four public links while signed out.
- [ ] Test the hosted app with a wallet extension and confirm permit expiry.
- [ ] Submit the four links on HackQuest after final approval.
