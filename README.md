# Headroom

[Take the judge tour](https://headroom-bnb.netlify.app/#/judges) · [Verify permissions in Privacy Lab](https://headroom-bnb.netlify.app/#/privacy-lab) · [Try a test wallet](https://headroom-bnb.netlify.app/#/testnet/compare) · [Watch the three-minute pitch](https://headroom-bnb.netlify.app/walkthrough.mp4)

**Payroll is Friday. The customer pays next month.** A parts supplier has shipped the order and earned the money. If one funder can cover only part of payroll, can another buy a share of the same invoice without seeing the first funder’s position?

Headroom lets three funders request shares of one buyer-approved invoice. A [smart contract](contracts/Vault.sol) on **BNB Smart Chain testnet (chain 97)** uses Zama’s fully homomorphic encryption to check how much of the invoice remains and whether the funder has enough cash. Both amounts stay encrypted. The buyer makes one repayment. Each funder can read its own result.

## What a second funder changes

In the fictional example, Alder Works needs 8,000 for payroll against an invoice of 10,000. Each funder pays 98 now for a claim of 100 at maturity. All figures use cUSDCMock test tokens.

| Funding       | Invoice value sold | Cash available at close | After payroll | Financing cost |
| ------------- | -----------------: | ----------------------: | ------------: | -------------: |
| Desk A only   |              6,000 |                   5,880 |   2,120 short |            120 |
| Desks A and B |              9,000 |                   8,820 |      820 left |            180 |

Desk B adds **2,940** in cash at an additional cost of **60**. If the buyer pays in full, Alder can collect the remaining 1,000, bringing total proceeds to 9,820. The 180 discount is 2% of the 9,000 sold. It goes to the funders before costs and losses. Headroom charges no platform fee.

The [pilot plan](docs/pilot.md) starts with a manufacturer that buys regularly from small suppliers and already works with several finance providers. It sets out how to test the demand, pricing and cost of running the program. No customer adoption or real financing is claimed.

## What to try

1. **[Judge tour](https://headroom-bnb.netlify.app/#/judges)** · Switch between **Desk A only** and **Desks A + B**. Under **Funding**, try a final request of 2,000 with just 1,000 left. Desk C keeps its entire deposit. Change the request to 1,000 in a fresh sample and it costs 980. Under **Repayment**, add the missing 100, split the payment and retry. Total credit stays at 10,000. These examples run locally without a wallet.
2. **[Privacy Lab](https://headroom-bnb.netlify.app/#/privacy-lab)** · Choose **Verify privacy on BNB Chain**. The app checks 35 encrypted references on each of three real testnet invoices against five participants and the vault, all at one block. That’s 630 permission checks without a signature, test gas or decryption. Expand **Compare both signed reads** to see the [supplier’s successful read](public/supplier-read.png) and [Desk C’s denial](public/desk-read.png) for the same advance. The supplier amount is masked in the capture. The [recorded result](evidence/browser-wallet.json) includes the encrypted reference.
3. **[Test wallet](https://headroom-bnb.netlify.app/#/testnet/compare)** · Connect a disposable chain 97 wallet and select **Check invoice access**. A one-day read permit costs no gas. An unassigned wallet should be denied access to the first invoice’s advance. A connection failure does not demonstrate a denial.
4. **Optional test transaction** · Under **Find the smaller number**, enter 42 and 17. Choose **Encrypt and review fee**, check the estimated test gas and confirm in your wallet. This replaces your previous comparison result for that address. After confirmation, select **Read my minimum** and sign a separate read permit. Expect 17. The comparison requires tBNB for gas and no token deposit or operator approval.

[Open the full guided example](https://headroom-bnb.netlify.app/#/demo) to switch roles, review a withdrawal or replay from approval. [Open the testnet register](https://headroom-bnb.netlify.app/#/testnet) to inspect public activity. The [homepage](https://headroom-bnb.netlify.app/) calculator uses fictional data.

## What the testnet records establish

The [original deployment](public/deployment.json) includes the [registry](https://testnet.bscscan.com/address/0xe2857c8e79a89649b3892068aff1198b5197ff98), a comparison contract and three invoice vaults. The [evidence index](submission/Evidence.md) links the oversized request, exact fit and short payment to their records.

- **Execution.** The [receipt report](evidence/readback.json) covers setup and three invoices, with 107 confirmed transactions costing 0.005456332 tBNB in total. The [signed reconciliation](evidence/reconciliation.json) checked all 15 participant statements, the short payment, the top-up, settlement retries, withdrawals and conservation of test tokens.
- **Source.** [Sourcify verified exact creation and runtime bytecode matches](docs/verification.md) for all five original contracts. Anyone can inspect them without a BscScan key. The [registry source](contracts/Registry.sol) shows how the buyer creates a vault. The [comparison contract](contracts/Probe.sol) handles the two-number test. BscScan lists transactions, but source verification there remains unconfirmed.
- **Separate supplier test.** A different supplier wallet opened funding and withdrew once after repayment. Two providers agreed on 24 receipts. This invoice sits outside the three examples used by Privacy Lab and the original reconciliation.

A receipt proves a call succeeded. A private statement is needed to confirm the amount credited. Permission checks cover the listed addresses only.

| Value                                                           | Buyer    | Supplier      | Each funder     | Public  |
| --------------------------------------------------------------- | -------- | ------------- | --------------- | ------- |
| Approved invoice amount                                         | Yes      | Separate copy | Hidden          | Hidden  |
| Funder request, cost and share                                  | Hidden   | Hidden        | Own only        | Hidden  |
| Total advance and retained share                                | Hidden   | After close   | Hidden          | Hidden  |
| Payment result                                                  | Yes      | Yes           | Own credit only | Hidden  |
| Deposits, cash and withdrawals                                  | Own only | Own only      | Own only        | Hidden  |
| Addresses, priority, timing, approvals and encrypted references | Visible  | Visible       | Visible         | Visible |

## Run locally

Use Node 24.24.0, pnpm 11.25.0 and Chrome on Windows. Install pnpm with Corepack or the standalone installer if needed. The sample requires no wallet, gas, Docker or WSL. Run these commands in the repository root.

```powershell
pnpm install --frozen-lockfile
pnpm compile
pnpm build
pnpm preview
```

Open [the local judge tour](http://127.0.0.1:48732/#/judges). Use `pnpm dev` for editing. Stop the preview before running the browser suite. On Linux install Chromium with `pnpm exec playwright install --with-deps chromium`.

```powershell
pnpm format:check
pnpm lint
pnpm typecheck
pnpm model
pnpm test
pnpm browser
```

CI runs local checks. The contract suite uses an isolated Hardhat network and FHEVM’s local cleartext test host. Browser tests store screenshots in `test-results/shots`. The following checks connect to BSC testnet.

## Verify the published deployment

After installing, compiling and building, run these checks without participant keys or test gas.

```powershell
pnpm permissions
pnpm readback
node scripts/verify-release.mjs --out=cache/verification
pnpm browser:live
pnpm browser:judges --local
pnpm browser:judges
```

- `pnpm permissions` repeats Privacy Lab’s public checks. `pnpm readback` checks the original transaction senders, methods, receipts, events, fees, block hashes and runtime bytecode against an independent endpoint.
- `verify-release.mjs` checks pinned compiler inputs and deployed code including immutable values. The command above keeps the generated verification files local. See [source verification](docs/verification.md) for reproduction and optional authorized publication.
- `pnpm browser:live` compares the local production build’s public records with independent chain queries. Set `$env:HEADROOM_SITE_URL = 'https://headroom-bnb.netlify.app'` to check the hosted app instead. Clear the override with `Remove-Item Env:HEADROOM_SITE_URL` afterward.
- `pnpm browser:judges` checks the tour, all 630 live permission queries, the two recorded reads and the public links at desktop and mobile widths. It uses the hosted site by default. Add `--local` to test the local build against the same chain.
- `pnpm browser:hosted` creates an unfunded, in-memory account and signs a single comparison read permit to test denial, account switching and refresh on the hosted site. Its provider cannot send transactions.

### Replay with the original disposable signers

The original account keys are deliberately excluded from the repository. A new wallet cannot reproduce another participant’s private statement.

- `pnpm browser:wallet` uses isolated local Chrome contexts. Its injected provider only signs scoped read permits. It checks statement values, hiding, disconnection and the two independent reads of the same encrypted supplier advance. The captures are written to `cache/advance-1.png` and `cache/advance-4.png`. Review the masked captures before updating the public pair.
- `pnpm probe:check` rechecks the comparison result and denial with the original buyer and supplier.
- `pnpm reconcile` uses [historical block reads](scripts/reconcile.ts). It checks the manifest’s block hashes against an archive RPC, then reads the original statements, five wallet balances, permissions and operator flags at the last recorded withdrawal block. It also checks credits at the short payment and successful settlement blocks. Later invoices can change current balances. Missing archive state stops the replay. Set `ARCHIVE_RPC_URL` to an archive-capable chain 97 endpoint if needed.

## Chain 97 simulations

For a fresh funded deployment, skip to the next section **before creating identities**. For simulations, use a separate checkout.

```powershell
pnpm identities
pnpm preflight
pnpm simulate
pnpm permit
pnpm scenario
pnpm rehearsal
pnpm browser:probe
```

`pnpm identities` creates five disposable accounts and three random register keys once in the ignored plaintext file `.secrets/chain97.json`. Restrict access to that directory. Never reuse a personal wallet, commit signing material, expose it to the frontend or include it in a release.

Preflight checks the chain, bytecode and token metadata. Simulate checks token behavior. Permit signs an isolated read request with a fresh in-memory account. Scenario tests allocation in a temporary vault. Rehearsal simulates registration, orders, short payment, top-up, settlement retries and withdrawals. Browser probe checks the web SDK against the test relayer. Simulations produce no transaction receipts or private payout evidence.

## Deploy a separate test program

Use a fresh, unfunded checkout. After installation and compilation, run `pnpm program:new` once. This saves a local backup of the reference manifest, initializes an empty deployment journal and creates new test identities. Never use this command to resume an existing deployment.

Use authorized **test tBNB on chain 97 only**. The buyer deploys the contracts. If only the buyer is funded, the fixture can transfer 0.002 tBNB to each of the other four disposable accounts. Check balances and current gas estimates first. Keep private RPC credentials out of source files.

```powershell
$env:BSC_RPC_URL = 'https://data-seed-prebsc-1-s1.bnbchain.org:8545'
$env:READBACK_RPC_URL = 'https://bsc-testnet.bnbchain.org'
pnpm preflight
pnpm run deploy
pnpm fixture
pnpm e2e
pnpm readback
pnpm reconcile
pnpm build
pnpm browser:live
pnpm browser:wallet
pnpm preview
```

1. **Deployment and inventory.** Deploy creates the registry and comparison contract. Fixture mints, approves and wraps 50,000 USDCMock per participant. Mint and wrap amounts are public. Equal starting inventories keep those amounts independent of order size. If minting or approval fails, inspect the supply and last receipt before proceeding.
2. **Invoices.** The test runs the comparison plus three separate invoices. Each funding cutoff is 420 seconds after the starting block time, with payment due at 450 seconds. The script waits for maturity. Check the UTC times in the app. The manifest records deployment details and confirmed hashes. Keep the invoice key mapping private.
3. **Recovery.** Retry the same command after a transient failure. The journal tracks successful actions and a private pending file guards a known broadcast. If the process stopped before saving the hash, reconcile the sender nonce and explorer history before resending. After a missed cutoff, process submitted requests, recover available credit and document a new test invoice.
4. **Wallet access.** The buyer opens `/#/testnet/new` with a preassigned 32-byte invoice key and four distinct participant addresses. The private workspace uses `/#/testnet/deal/<vault>` and the public record uses `/#/testnet/public/<vault>`. Use separate disposable wallet profiles. CLI identities are not automatically available to the browser. Reading may require separate permits for the vault and token.
5. **Deposits.** ERC-7984 operator permission can cover the holder’s full confidential balance until expiry. Check the vault address. This vault pulls funds only on the holder’s own deposit call. Web approvals expire after ten minutes. Use **Revoke operator** to end access earlier. Direct transfers do not count as deposits.

## Video and hosting

The [narrated walkthrough](public/walkthrough.mp4) runs 180 seconds with [21 caption cues](public/walkthrough.vtt). See the [shot list](submission/Video.md) and [caption text](submission/Captions.md). To render a review copy, build the app and run `pnpm record`. The recorder uses public testnet data and the signed read captures. It writes to `cache/pitch/`. Without an audio track the review copy is silent.

To replace the release, set `HEADROOM_NARRATION` to the path of a synchronized narration track and run `pnpm record --replace`, then `pnpm build`. This updates the public MP4, its WebVTT file, the caption text and a Git-ignored copy at `submission/Headroom.mp4`.

Publish only `dist/` at the site root. The [Netlify site](https://headroom-bnb.netlify.app/) uses a static build. A GitHub push alone does not deploy it. Keep `public/_headers` for cross-origin isolation, SDK workers and manifest cache control. Hash routes need no redirects.

## Limits before real use

A vault has one buyer, one supplier and three desks in fixed A, B, C priority. Each desk submits once. The invoice key prevents reuse within that registry. A dishonest buyer could issue another key or arrange financing elsewhere. Headroom cannot authenticate delivery, establish legal assignment or guarantee repayment. A default leaves future claims unfunded.

Public token wrapping, transaction patterns, fixed prices and a participant’s own results can reveal bounds. Hiding amounts clears the app view. Earlier decryption grants persist. RPC and relayer outages can delay checks and recovery.

The contracts are unaudited and restricted to development and testnet. Read [capacity, risks and production requirements](docs/readiness.md), [accounting and privacy](docs/architecture.md), [related work](docs/competition.md), [dependencies](docs/compatibility.md), [submission checklist](submission/Checklist.md) and [licenses](NOTICE.md).
