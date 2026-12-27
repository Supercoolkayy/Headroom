# Headroom

**Two desks can finance one invoice without seeing each other’s positions. A third cannot buy more than remains.**

Headroom helps suppliers get cash before an invoice is due. Multiple funders can buy shares of a buyer-approved invoice. The vault checks each request against the remaining invoice value and the funder’s deposit under encryption. When the buyer pays in full, the vault splits one payment among the funders and the supplier.

Headroom is deployed on **BNB Smart Chain testnet, chain 97**. The [registry](https://testnet.bscscan.com/address/0xe2857c8e79a89649b3892068aff1198b5197ff98) fixes the buyer and the sponsor’s confidential test token. Open the [first vault](https://testnet.bscscan.com/address/0x9B3aa8a3324860F97334844c5278C0426A3f6347) or inspect the [transaction manifest](public/deployment.json). The homepage calculator and guided example use fictional data on the device. [Try the app](https://headroom-bnb.netlify.app/) · [Watch the three-minute pitch](https://headroom-bnb.netlify.app/walkthrough.mp4) · [Browse the code](https://github.com/Supercoolkayy/Headroom)

## Where to start

| View                                                                           | What to try                                                                                       |
| ------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| [Home](https://headroom-bnb.netlify.app/) · `/`                                | Explore the invoice simulator or use the watch button for the three-minute captioned walkthrough. |
| [Guided example](https://headroom-bnb.netlify.app/#/demo) · `/#/demo`          | Open Alder’s supplier statement and switch roles. No wallet required.                             |
| [Testnet workspace](https://headroom-bnb.netlify.app/#/testnet) · `/#/testnet` | Inspect testnet evidence or connect a disposable chain 97 wallet.                                 |

Select **Guide** or any numbered step for an explanation and a way to continue. **Review withdrawal** starts from the funded invoice. Use **Review as buyer** and **View supplier proceeds** to complete the example. **Replay from approval** creates a fresh invoice. The Headroom logo returns home.

## One minute for judges

1. Open the [guided example](https://headroom-bnb.netlify.app/#/demo). Alder can withdraw 8,820 today and receive 1,000 more if the buyer pays in full. Financing costs 180. Choose **Desk C** in the top bar. Cedar has no allocation and retains its entire 6,000 deposit.
2. Select **Compare with public record**. Neither the position nor the supplier’s residual appears. Switch to **Buyer**, review a deposit, allocate payment and retry. Switch back to Supplier to reconcile. Use **Review withdrawal** to take free cash.
3. **Try exact fit** opens a fresh sample with C buying 1,000 for 980. **Try shortfall** opens another with 9,900 deposited against 10,000 and an earlier advance withdrawn. Add 100, allocate, then check the supplier’s remaining 1,000. **Replay from approval** walks through all three deposits and order reviews. The account menu contains mobile navigation.
4. **Open testnet** clears the sample session. Select a row while disconnected to open its verified public activity. To try the permission check, open **How we tested private access**, connect a test wallet on chain 97 and choose **Check my access**. The comparison contract grants access to the buyer only. Other wallets should receive a denial. A read permit needs a wallet signature and no gas. See [recorded observations](submission/Evidence.md).

## Check the deployment without spending test gas

The December 27 run confirmed **107 transactions across three invoices**, using 0.005456332 tBNB. The [receipt report](evidence/readback.json) records independent bytecode and transaction checks. The [private reconciliation](evidence/reconciliation.json) confirms all 15 statements, the 630 permission checks, the short payment, settlement retries and final cash conservation. Go to the [evidence index](submission/Evidence.md) for the three public records and their accelerated UTC deadlines.

Run `pnpm compile`, `pnpm readback`, `pnpm build` and `pnpm browser:live`. The first verification uses an independent BSC endpoint for transaction receipts, sender and method checks, events, fees and runtime bytecode. The browser check compares the app’s linked receipts to separately queried events and encrypted references. No signer is required.

With the original disposable signers only, `pnpm probe:check` repeats the scoped read and denial. `pnpm browser:wallet` uses isolated Chrome profiles and a Playwright wallet limited to the test read permits. It cannot sign transactions. `pnpm reconcile` checks the five balances, all statements, prior credit handles, operator revocations and role-specific permissions. It assumes no intervening transactions against these synthetic accounts.

## Windows 11 · PowerShell

Use Node 24.24.0, pnpm 11.25.0 and Chrome. No Docker, WSL, private key or gas is needed for the sample. Run commands in this directory. If pnpm is missing, install the pinned version with Corepack or the standalone pnpm installer. The source distribution includes the lockfile and generated ABI. The provided working copy also has a built dist directory.

```powershell
pnpm install --frozen-lockfile
pnpm compile
pnpm build
pnpm preview
```

Open http://127.0.0.1:48732/ in a browser. Use a second PowerShell for checks. For editing, use `pnpm dev`. On Linux install Chromium with `pnpm exec playwright install --with-deps chromium`. The minimum rerun sequence is below. The local suite uses isolated simulated Hardhat nodes. Its ACL tests use FHEVM’s user-decrypt API on the local cleartext host. Rendering the sample never connects to that host.

```powershell
pnpm format:check
pnpm lint
pnpm typecheck
pnpm model
pnpm test
pnpm browser
```

Browser tests store screenshots in `test-results/shots`. CI only runs local checks. Keep private logs, generated identities and test caches out of shared copies.

To refresh the homepage video, build the latest screens, record them, then rebuild to include the new video.

```powershell
pnpm build
pnpm record
pnpm build
```

Recording generates the tracked web copy at `public/walkthrough.mp4` and the Git-ignored submission copy at `submission/Headroom.mp4`. Both contain the same silent, captioned 180-second walkthrough. Recording requires access to public chain data and a matching browser denial capture. See the [shot list](submission/Video.md).

## Chain 97 without a broadcast

```powershell
pnpm identities
pnpm preflight
pnpm simulate
pnpm permit
pnpm scenario
pnpm rehearsal
pnpm browser:probe
```

Identities creates five independent disposable accounts and three persistent high-entropy synthetic register keys once in ignored `.secrets/chain97.json`. Only addresses are printed. The file is plaintext on the local machine. Keep it in an access-controlled directory and never copy it to the web root, upload it, use real assets or reuse a personal wallet. Simulations use public caller addresses only. The separate `pnpm permit` check creates a fresh empty in-memory Node wallet and signs an SDK read permit for cUSDCMock. It validates the signature, scope and session isolation without broadcasting or requesting a decryption. Preflight snapshots bytecode and metadata. Simulate exercises the sponsor’s token behavior. Scenario exercises the full allocation against the deployed protocol using a temporary vault, then discards the state. Rehearsal runs the registry, three orders, a shortfall, top-up, two further settlement attempts and withdrawals across temporary BSC blocks. All 45 calls within a single eth_simulateV1 request completed on the observed run. Neither simulation reveals the private results. Browser probe builds the browser SDK separately with the same Vite settings and uses the actual test relayer. No receipt exists for an eth_call.

## Funded testnet rehearsal

The included manifest already points at the reference deployment. To reproduce from scratch, start from a separate, clean source copy and run `pnpm program:new` **before creating any identities there**. It backs up the original manifest locally, starts an empty chain 97 journal and creates new test accounts. Keep the original working copy and its test signers intact. Resuming an existing run never requires initializing a new program.

Only fund the five disposable identities with **test tBNB on chain 97**. The buyer deploys the program. If only the buyer is funded, the fixture can send 0.002 tBNB each to the other four from that test balance. Gas prices change. Check balances and estimates before running. Confirm that every signer and unit of test gas is authorized. Never use mainnet. An RPC override is a PowerShell environment variable, not a committed key.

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

- Deploy creates one Registry and a standalone Probe. Fixture provisions the same 50,000 USDCMock test inventory per identity, approves that amount and wraps it. Public mint and wrap amounts reveal inventory. Equal inventory avoids encoding individual orders at this boundary. If sponsor minting or approval fails, stop and inspect supply and the last receipt. No automatic fallback token is used.
- E2E exercises the probe and a denied wallet, then runs reference, exact-fit and shortfall payables with separate stored keys. Windows use the latest block time plus 420 seconds for close and 450 for maturity. Actual UTC times are displayed in the app. The script waits for maturity. The public deployment manifest starts with null addresses. As transactions confirm, it records hashes, block hashes, addresses, gas, compiler and source commit when available. Only print or share sanitized evidence. Keep the register mapping private.
- Retry the same command after a transient failure. Successful named actions are journaled. The ignored pending file guards a known in-flight hash. If the process dies between broadcast and recording the hash, first reconcile sender nonce and explorer history manually. Never start a second program to evade a duplicate or overwrite a key. If the cutoff was missed, process the submitted orders, recover free credit and document a fresh fictional payable. A confirmed transaction alone never proves the economic outcome.
- Readback independently validates block hashes and receipts. Verify uses the Hardhat explorer plugin and ETHERSCAN_API_KEY from the terminal. An explorer API key may be required. Verification publishes source to the explorer, so run it only with release authorization. Inspect the resulting links on [testnet BscScan](https://testnet.bscscan.com/).
- Browser routes are `/#/testnet`, `/#/testnet/new`, `/#/testnet/deal/<vault>` and `/#/testnet/public/<vault>`. A buyer-only setup form accepts the buyer’s preassigned 32-byte key and four distinct addresses. Use separate test wallet profiles with their own accounts. A CLI-generated account is not available to the browser automatically. Never put a private key in a frontend environment variable. Amounts are encrypted in the browser. Reading a statement can require separate signed permits for the vault and token. Hide values or disconnect to drop the session.
- Approve only the exact vault you checked. ERC-7984 operators can move the holder’s full confidential balance until expiry. This vault only pulls on a holder’s own deposit call. Web approvals expire after 10 minutes. Use **Revoke operator** to end access early. No direct token transfer is booked as a deposit. See [accounting and risks](docs/architecture.md).

## Hosting and delivery

The [public site](https://headroom-bnb.netlify.app/) serves the contents of `dist/` at the root of a Netlify site. It was deployed from the reviewed static build. Pushing a commit to GitHub does not update this deployment. Build with `pnpm build` and publish only `dist/`. The supplied `public/_headers` file enables cross-origin isolation, permits SDK workers and prevents caching the deployment manifest. Hash navigation needs no redirects.

To repeat the signed-out checks in PowerShell after building, run

```powershell
$env:HEADROOM_SITE_URL = 'https://headroom-bnb.netlify.app'
pnpm browser:live
Remove-Item Env:HEADROOM_SITE_URL
```

This checks the hosted manifest, headers, public records, desktop and mobile layout, and disconnected wallet prompt against independent testnet queries. Without that variable the same command uses a local preview. The separate `pnpm browser:wallet` test always runs against localhost with disposable signers. Never upload signing keys, account files or environment files.

Use `pnpm browser:hosted` to repeat the new-wallet check on the public site. It generates an unfunded test account in memory and signs one read permit scoped to the comparison contract on chain 97. It checks for the permission denial, switches to another unassigned account and confirms that a reload clears the connection. The test provider cannot submit transactions.

## Verification and permissions

The Windows checks passed 21 Hardhat tests, six model and privacy tests and 14 production browser tests. The local tests include 600 seeded books and 15 contract comparisons. The local close measured 2,988,647 gas, 3,183,064 HCU and 1,248,000 depth. Chrome encrypted the two live probe inputs in 29.434 seconds. The initial Node read of the result took 15.842 seconds with the permit. See the [browser wallet timings](evidence/browser-wallet.json), [transaction gas](public/deployment.json) and [evidence index](submission/Evidence.md). Timings depend on the device, RPC and relayer.

| Output                                  | Buyer   | Supplier      | Funders         | Public  |
| --------------------------------------- | ------- | ------------- | --------------- | ------- |
| Approved face                           | Own     | Separate copy | Hidden          | Hidden  |
| Request, cost and position              | Hidden  | Hidden        | Own only        | Hidden  |
| Advance and retained face               | Hidden  | After batch   | Hidden          | Hidden  |
| Payment result                          | Yes     | Yes           | Own credit only | Hidden  |
| Cash and withdrawals                    | Own     | Own           | Own only        | Hidden  |
| Addresses, timing, activity and handles | Visible | Visible       | Visible         | Visible |

The buyer must keep a single register and consistently use the same payable key. No check prevents deliberate re-keying or external financing. Private outputs can reveal bounds to participants. Past decryption rights endure. A buyer default leaves future claims unfunded. External RPC log limits, a pending broadcast without a locally recorded hash and relayer outages can require manual reconciliation. See the operating notes and limitations before relying on the demonstration.

See [stack and references](docs/compatibility.md), [competitors](docs/competition.md), [design and limits](docs/architecture.md), [submission gates](submission/Checklist.md) and [licenses](NOTICE.md). The prototype has no audit and establishes no legal assignment, identity verification or guarantee of repayment.
