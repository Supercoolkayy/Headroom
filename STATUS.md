# Headroom · 27 December 2026 UTC

**BSC testnet run complete.** The registry, comparison probe and three vaults are live on chain 97. The second RPC verified all 107 successful receipts and runtime bytecode. Gas used was 54,563,320, costing 0.005456332 tBNB. All 15 statements, five final wallet balances, 16 historical credits, 630 permission checks and 15 operator checks matched. See [the evidence index](submission/Evidence.md).

The 21 Hardhat tests, six model and privacy tests and 14 offline browser tests passed. Independent browser checks compared the three public timelines on desktop and mobile. Isolated Chrome profiles signed read permits through a test provider, verified the expected results and demonstrated access denial. The three-minute video includes that denial and the public transaction links.

Next command for a local preview is `pnpm preview` after `pnpm build`. Use `pnpm readback` to repeat receipt verification with compiled artifacts. No further deployment or funding is needed. Keep the original disposable signers local.

The [public workspace](https://headroom-bnb.netlify.app/#/testnet) and [three-minute pitch](https://headroom-bnb.netlify.app/walkthrough.mp4) are available without signing in. The hosted browser checks passed at 1440 and 390 px, including the manifest, isolation headers, 56 timeline events across three vaults and 105 encrypted references. The [source repository](https://github.com/Supercoolkayy/Headroom) and the hosted build are maintained separately.

All four links are public, including the [six-post X thread](https://x.com/supercoolkay4/status/2137235985784345086). The final HackQuest submission is pending. Check the hosted app with a wallet extension before submission. Explorer source publication is separate and needs authorization and an API key. See [the release checklist](submission/Checklist.md).
