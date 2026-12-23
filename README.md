# Headroom

**Two desks can finance one invoice without seeing each other’s positions. A third cannot buy more than remains.**

Headroom helps suppliers get cash before an invoice is due. Multiple funders can buy shares of a buyer-approved invoice. The vault checks each request against the remaining invoice value and the funder’s deposit under encryption. When the buyer pays in full, the vault splits one payment among the funders and the supplier.

This is a BNB Smart Chain testnet prototype. The homepage simulator and guided example use the same local accounting model and fictional data. Neither requires a wallet or moves tokens. A funded deployment and the four public submission links are still pending.

## Where to start

| View                                                                 | What to try                                                                                       |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| [Home](http://127.0.0.1:48732/) · `/`                                | Explore the invoice simulator or use the watch button for the three-minute captioned walkthrough. |
| [Guided example](http://127.0.0.1:48732/#/demo) · `/#/demo`          | Open Alder’s supplier statement and switch roles. No wallet required.                             |
| [Testnet workspace](http://127.0.0.1:48732/#/testnet) · `/#/testnet` | Inspect testnet evidence or connect a disposable chain 97 wallet.                                 |

Select **Guide** or any numbered step for an explanation and a way to continue. **Review withdrawal** starts from the funded invoice. Use **Review as buyer** and **View supplier proceeds** to complete the example. **Replay from approval** creates a fresh invoice. The Headroom logo returns home.

## One minute for judges

1. Start the local preview below and open the [guided example](http://127.0.0.1:48732/#/demo). Alder can withdraw 8,820 today and receive 1,000 more if the buyer pays in full. Financing costs 180. Choose **Desk C** in the top bar. Cedar has no allocation and retains its entire 6,000 deposit.
2. Select **Compare with public record**. Neither the position nor the supplier’s residual appears. Switch to **Buyer**, review a deposit, allocate payment and retry. Switch back to Supplier to reconcile. Use **Review withdrawal** to take free cash.
3. **Try exact fit** opens a fresh sample with C buying 1,000 for 980. **Try shortfall** opens another with 9,900 deposited against 10,000 and an earlier advance withdrawn. Add 100, allocate, then check the supplier’s remaining 1,000. **Replay from approval** walks through all three deposits and order reviews. The account menu contains mobile navigation.
4. **Open testnet** clears the sample session. An unconfigured build explicitly says so. A browser with an injected chain 97 wallet can check real encrypted input proofs against the sponsor token even before deployment. This check only simulates calls. See [recorded observations](submission/Evidence.md).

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

Recording generates the tracked web copy at `public/walkthrough.mp4` and the Git-ignored submission copy at `submission/Headroom.mp4`. Both contain the same silent, captioned 180-second walkthrough with local tests and a testnet simulation. See the [shot list](submission/Video.md) for the live evidence still required.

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

Only fund the five disposable identities with **test tBNB on chain 97**. The buyer deploys the program. If only the buyer is funded, the fixture can send 0.002 tBNB each to the other four from that test balance. Gas prices change. Check balances and estimates before running. Confirm that every signer and unit of test gas is authorized. Never use mainnet. An RPC override is a PowerShell environment variable, not a committed key.

```powershell
$env:BSC_RPC_URL = 'https://data-seed-prebsc-1-s1.bnbchain.org:8545'
$env:READBACK_RPC_URL = 'https://bsc-testnet.bnbchain.org'
pnpm preflight
pnpm run deploy
pnpm fixture
pnpm e2e
pnpm readback
pnpm verify
pnpm build
pnpm preview
```

- Deploy creates one Registry and a standalone Probe. Fixture provisions the same 50,000 USDCMock test inventory per identity, approves that amount and wraps it. Public mint and wrap amounts reveal inventory. Equal inventory avoids encoding individual orders at this boundary. If sponsor minting or approval fails, stop and inspect supply and the last receipt. No automatic fallback token is used.
- E2E exercises the probe and a denied wallet, then runs reference, exact-fit and shortfall payables with separate stored keys. Windows use the latest block time plus 420 seconds for close and 450 for maturity. Actual UTC times are displayed in the app. The script waits for maturity. The public deployment manifest starts with null addresses. As transactions confirm, it records hashes, block hashes, addresses, gas, compiler and source commit when available. Only print or share sanitized evidence. Keep the register mapping private.
- Retry the same command after a transient failure. Successful named actions are journaled. The ignored pending file guards a known in-flight hash. If the process dies between broadcast and recording the hash, first reconcile sender nonce and explorer history manually. Never start a second program to evade a duplicate or overwrite a key. If the cutoff was missed, process the submitted orders, recover free credit and document a fresh fictional payable. A confirmed transaction alone never proves the economic outcome.
- Readback independently validates block hashes and receipts. Verify uses the Hardhat explorer plugin and ETHERSCAN_API_KEY from the terminal. An explorer API key may be required. Verification publishes source to the explorer, so run it only with release authorization. Inspect the resulting links on [testnet BscScan](https://testnet.bscscan.com/).
- Browser routes are `/#/testnet`, `/#/testnet/new`, `/#/testnet/deal/<vault>` and `/#/testnet/public/<vault>`. A buyer-only setup form accepts the buyer’s preassigned 32-byte key and four distinct addresses. Use separate test wallet profiles with their own accounts. A CLI-generated account is not available to the browser automatically. Never put a private key in a frontend environment variable. Amounts are encrypted in the browser. Reading a statement can require separate signed permits for the vault and token. Hide values or disconnect to drop the session.
- Approve only the exact vault you checked. ERC-7984 operators can move the holder’s full confidential balance until expiry. This vault only pulls on a holder’s own deposit call. Web approvals expire after 10 minutes. Use **Revoke operator** to end access early. No direct token transfer is booked as a deposit. See [accounting and risks](docs/architecture.md).

## Hosting and delivery

No public host is configured. After authorization and a successful live rehearsal, rebuild with the verified manifest. Publish **only dist/** at the root of an HTTPS static host. The supplied _headers file sets cross-origin isolation and permits SDK workers. On hosts without _headers support configure the equivalent headers explicitly. Set the MIME type for JS modules, fonts and WebAssembly. Disable caching for deployment.json. Hash-based navigation does not need rewrite rules. Do not enable analytics. Open a direct public link in a clean disconnected browser, reload, verify all assets and explorer links, then repeat in separate funded browser profiles and capture the live outcome and denied read. Confirm the four links independently before submitting.

## Verification and permissions

The Windows checks passed 21 Hardhat tests, 6 model and privacy tests and 14 production browser tests, including the landing page, sample calculator, film, navigation and responsive layout. Local tests include 600 seeded books and 15 separate contract comparisons. The local close measured 2,988,647 gas, 3,183,064 HCU and 1,248,000 depth. The chain 97 rehearsal measured 1,489,211 simulated gas for the close. Browser encryption took 19.537 seconds for two inputs on one run. Signing a separate in-memory SDK permit took 981 ms. No live decryption time or mined gas figure is available. These are individual observations. See [evidence and reproduction commands](submission/Evidence.md).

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
