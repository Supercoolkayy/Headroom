import Evidence from "./Evidence";
import { SessionFence } from "./identity";
import { useCallback, useState, useEffect, useRef } from "react";
import {
  createWalletClient,
  custom,
  isAddress,
  zeroAddress,
  getContract,
  type Address,
  type Hex,
  type EIP1193Provider,
  type WalletClient,
  encodeFunctionData,
  parseEventLogs,
} from "viem";
import { bscTestnet } from "viem/chains";
import { token, rpc, publicReader, explorer, same, cashAbi } from "./chain";
import { Vault } from "./generated/Vault";
import { Registry } from "./generated/Registry";
import { activity, privateRead, terms, references, type Entries, type Terms } from "./bookchain";
import {
  Frame,
  Heading,
  Icon,
  Register,
  Timeline,
  ReviewDialog,
  Paper,
  Row,
  roles,
  short,
  type Review,
  type Entry,
} from "./ui";
import { Statement, badgeFor, type Figures } from "./Statement";
const p = publicReader(import.meta.env.VITE_BSC_RPC_URL || rpc);
type Provider = EIP1193Provider;
const injected = () => (window as Window & { ethereum?: Provider }).ethereum;
const root = "#/testnet";
const navigate = (suffix = "") => {
  location.hash = root + suffix;
};
const date = (n: number) => new Date(n * 1000).toISOString().slice(0, 19).replace("T", " ") + " UTC";
const link = (a: Address) => (
  <a href={explorer + "/address/" + a} rel="noreferrer" target="_blank">
    {short(a)} ↗
  </a>
);
function problem(e: unknown) {
  const s = String(e);
  if (!navigator.onLine) return "Offline. Reconnect before continuing.";
  if (/reject|denied by user|4001/i.test(s)) return "The wallet declined. No new action was confirmed.";
  if (/funds|gas/i.test(s)) return "Check test tBNB for gas and the transaction limit.";
  if (/operator|ApprovalRequired/i.test(s)) return "Operator approval expired. Reauthorize the vault.";
  if (/not.?allowed|denied|entitled|permission|unauthor/i.test(s))
    return "Access denied. Only the authorized wallet may read this output.";
  if (/timeout|timed out|relayer/i.test(s))
    return "Network or relayer timed out. No private result is available.";
  if (/revert/i.test(s))
    return "The contract rejected this action. Check the cutoff, permissions, deposit and payable key.";
  return "Could not complete this request. Check the network, registry and wallet, then refresh.";
}
function publicPath(a: Address) {
  return "/public/" + a;
}
export default function Live({ path }: { path: string[] }) {
  const pub = path[0] === "public",
    create = path[0] === "new";
  const target = path[1] && isAddress(path[1]) ? path[1] : undefined;
  const [factory, setFactory] = useState<Address>();
  const [example, setExample] = useState<Address>();
  const [checked, ready] = useState(false);
  const [rows, setRows] = useState<Entry[]>([]);
  const [deal, setDeal] = useState<Terms>();
  const [events, feed] = useState<Entries>([]);
  const [handles, refs] = useState<Hex[]>([]);
  const [account, accountSet] = useState<Address>();
  const [wrong, network] = useState(false);
  const [buyer, setBuyer] = useState<Address>();
  const [fig, show] = useState<Figures>();
  const [approved, operator] = useState(false);
  const [pending, mark] = useState<Hex | undefined>(
    () => (localStorage.getItem("headroom.pending") as Hex) || undefined,
  );
  const [notice, say] = useState("");
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const [review, ask] = useState<Review>();
  const [revision, refresh] = useState(0);
  const [lookup, look] = useState("");
  const [form, edit] = useState<string[]>(["", "", "", "", "", "60", "120"]);
  const fence = useRef(new SessionFence());
  const role = deal?.people.findIndex((a) => same(a, account)) ?? -1;
  const hide = useCallback(() => {
    fence.current.hide();
    show(undefined);
    ask(undefined);
    edit(["", "", "", "", "", "60", "120"]);
  }, []);
  const clear = useCallback(() => {
    fence.current.reset();
    hide();
    accountSet(undefined);
    operator(false);
    network(false);
    say("");
    fail("");
    lock(false);
  }, [hide]);
  useEffect(() => {
    const provider = injected();
    function changed() {
      clear();
      say("Session cleared. Reconnect to read your statement.");
    }
    function offline() {
      hide();
      fail("Offline. Reconnect to refresh the record.");
    }
    const back = () => {
      clear();
      refresh((n) => n + 1);
    };
    addEventListener("offline", offline);
    addEventListener("online", back);
    addEventListener("pagehide", clear);
    addEventListener("pageshow", back);
    provider?.on("accountsChanged", changed);
    provider?.on("chainChanged", changed);
    provider?.on("disconnect", changed);
    return () => {
      fence.current.reset();
      provider?.removeListener("accountsChanged", changed);
      provider?.removeListener("chainChanged", changed);
      provider?.removeListener("disconnect", changed);
      removeEventListener("offline", offline);
      removeEventListener("online", back);
      removeEventListener("pagehide", clear);
      removeEventListener("pageshow", back);
    };
  }, [clear, hide]);
  useEffect(() => {
    if (account) {
      const id = setTimeout(() => {
        clear();
        say("Session expired. Reconnect to continue.");
      }, 300000);
      return () => clearTimeout(id);
    }
  }, [account, clear]);
  useEffect(() => {
    let active = true;
    async function load() {
      if (revision > 0) ready(false);
      const info = await (await fetch("/deployment.json", { cache: "no-store" })).json();
      if (!active) return;
      if (info.chainId !== 97 || !info.factory || !isAddress(info.factory)) {
        ready(true);
        return;
      }
      const address: Address = info.factory;
      const reg = getContract({ address, abi: Registry, client: p });
      if ((await p.getChainId()) !== 97 || !same(token, await reg.read.asset()))
        throw Error("Invalid network");
      const owner = await reg.read.buyer();
      if (!active) return;
      setBuyer(owner);
      setFactory(address);
      setExample(info.exampleVault);
      if (target) {
        const t = await terms(p, address, target);
        if (!active) return;
        setDeal(t);
        const [items, values] = await Promise.all([activity(p, t), pub ? references(p, target) : []]);
        if (active) {
          feed(items);
          refs(values);
        }
      } else if (!create && !pub) {
        const count = Number(await reg.read.count());
        const list: Entry[] = [];
        for (let i = count - 1; i >= 0 && active; i--) {
          const a = await reg.read.vaults([BigInt(i)]);
          const t = await terms(p, address, a);
          list.push({
            id: a,
            other: short(t.people[1]),
            due: date(t.due),
            stage: badgeFor(-1, t.phase),
            select: () => navigate("/deal/" + a),
          });
        }
        if (active) setRows(list);
      }
      if (active) ready(true);
    }
    load().catch((e) => {
      if (active) {
        ready(true);
        fail(problem(e));
      }
    });
    return () => {
      active = false;
    };
  }, [revision, target, create, pub]);
  useEffect(() => {
    if (!account || !target || wrong || pub) return;
    let active = true;
    if (revision > 0) operator(false);
    const check = async () => {
      const value = await p.readContract({
        address: token,
        abi: cashAbi,
        functionName: "isOperator",
        args: [account, target],
      });
      if (active) operator(value);
    };
    const sync = () =>
      check().catch(() => {
        if (active) operator(false);
      });
    sync();
    const interval = setInterval(sync, 15000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [account, wrong, revision, target, pub]);
  useEffect(() => {
    if (!pending || pub) return;
    let active = true;
    if (revision > 0) say("Checking transaction receipt");
    p.waitForTransactionReceipt({ hash: pending, confirmations: 2, timeout: 90000 })
      .then((r) => {
        if (!active) return;
        localStorage.removeItem("headroom.pending");
        mark(undefined);
        hide();
        if (r.status === "success") {
          say("Confirmed. Read your statement to check the result.");
          const created = parseEventLogs({ abi: Registry, eventName: "Created", logs: r.logs })[0];
          if (created) navigate("/deal/" + created.args.vault);
        } else fail("Transaction reverted. Funds and terms were not changed.");
        refresh((n) => n + 1);
      })
      .catch(() => {
        if (active) fail("Receipt still unconfirmed. Check the explorer and refresh. Retry is locked.");
      });
    return () => {
      active = false;
    };
  }, [pending, revision, pub, hide]);
  async function connect() {
    const provider = injected();
    if (!provider) {
      fail("No browser wallet detected. Use a browser with an injected wallet or inspect the public record.");
      return;
    }
    fail("");
    try {
      if (wrong) {
        await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x61" }] });
        return;
      }
      const [a] = await provider.request({ method: "eth_requestAccounts" });
      const chain = await provider.request({ method: "eth_chainId" });
      const current = await provider.request({ method: "eth_accounts" });
      if (!same(current[0], a)) return;
      hide();
      network(Number(chain) !== 97);
      accountSet(a);
      say("");
    } catch (e) {
      fail(problem(e));
    }
  }
  async function run(fn: (wallet: WalletClient, who: Address, current: () => boolean) => Promise<void>) {
    const provider = injected();
    if (!account || busy || wrong || !provider) return;
    const { current, sameAccount } = fence.current.ticket();
    const w = createWalletClient({ chain: bscTestnet, account, transport: custom(provider) });
    lock(true);
    fail("");
    say("");
    try {
      if ((await w.getChainId()) !== 97 || !same((await w.getAddresses())[0], account))
        throw Error("Wallet changed");
      if (current()) await fn(w, account, current);
    } catch (e) {
      if (current()) {
        say("");
        fail(problem(e));
      }
    } finally {
      if (sameAccount()) lock(false);
    }
  }
  function read() {
    if (fig) {
      hide();
      say("");
      return;
    }
    if (!deal || !factory) return;
    run(async (w, _, current) => {
      say("Reading your result · Sign the wallet permits for your statement and token balance.");
      const { browserSession } = await import("./webCrypto");
      if (!current()) return;
      const s = browserSession(w);
      try {
        const latest = await terms(p, factory, deal.address);
        if (!current()) return;
        const result = await privateRead(p, latest, role, s);
        if (current()) {
          setDeal(latest);
          show(result);
          say("Private amounts shown for this session.");
        }
      } finally {
        s.sdk.dispose();
      }
    });
  }
  const blocks = busy || !!pending;
  function commit() {
    const r = review;
    if (!r || pending || !factory) return;
    ask(undefined);
    run(async (w, who, current) => {
      const block = await p.getBlock();
      if (!current()) return;
      if ((await p.getBalance({ address: who })) === 0n) throw Error("gas");
      const now = Number(block.timestamp);
      let to: Address;
      let data: Hex;
      if (r.kind === "create") {
        to = factory;
        data = encodeFunctionData({
          abi: Registry,
          functionName: "create",
          args: [
            form[0] as Hex,
            form[1] as Address,
            [form[2], form[3], form[4]] as Address[] as [Address, Address, Address],
            now + 60 * Number(form[5]),
            now + 60 * Number(form[6]),
          ],
        });
      } else {
        if (!deal) return;
        const a = deal.address;
        to = a;
        switch (r.kind) {
          case "approve":
          case "revoke":
            to = token;
            data = encodeFunctionData({
              abi: cashAbi,
              functionName: "setOperator",
              args: [a, r.kind === "approve" ? now + 600 : 0],
            });
            break;
          case "confirm":
            data = encodeFunctionData({
              abi: Vault,
              functionName: "confirm",
              args: [await p.readContract({ address: a, abi: Vault, functionName: "supplierFace" })],
            });
            break;
          case "deposit":
          case "request":
          case "propose": {
            if (
              r.kind === "deposit" &&
              !(await p.readContract({
                address: token,
                abi: cashAbi,
                functionName: "isOperator",
                args: [who, a],
              }))
            )
              throw Error("operator expired");
            if (!current() || !r.amount) return;
            say("Encrypting on this device");
            const { browserSession } = await import("./webCrypto");
            if (!current()) return;
            const s = browserSession(w);
            const cash = r.kind === "deposit";
            try {
              const value = cash ? r.amount : r.amount / (100n * dealUnit);
              const args = await s.encrypt(a, who, value, cash ? "euint64" : "euint32");
              data = encodeFunctionData({ abi: Vault, functionName: r.kind, args });
            } finally {
              s.sdk.dispose();
            }
            break;
          }
          default:
            data = encodeFunctionData({ abi: Vault, functionName: r.kind });
            break;
        }
      }
      const gas = await p.estimateGas({ account: who, to, data });
      if (
        !current() ||
        (await w.getChainId()) !== 97 ||
        !same((await w.getAddresses())[0], who) ||
        !current()
      )
        return;
      say("Confirm in wallet");
      const hash = await w.sendTransaction({
        chain: bscTestnet,
        account: who,
        to,
        data,
        gas: (gas * 12n) / 10n,
      });
      localStorage.setItem("headroom.pending", hash);
      if (current()) {
        hide();
        say("Waiting for network");
      }
      mark(hash);
    });
  }
  const goPublic = target ?? example;
  const record = goPublic ? () => navigate(publicPath(goPublic)) : undefined;
  const wallet = (
    <button type="button" onClick={account && !wrong ? clear : connect}>
      {wrong ? "Switch network" : account ? "Disconnect" : "Connect wallet"}
    </button>
  );
  const strip = (
    <>
      <strong>BSC testnet · 97</strong>
      <div className="between testnet">
        {!pub && wallet}
        <a href="#/demo">
          Guided example <Icon />
        </a>
      </div>
    </>
  );
  const profile = (
    <span>
      {pub ? "Public view" : account ? short(account) : "Testnet"}
      <small>{pub ? "Read only" : (roles[role] ?? "Workspace")}</small>
    </span>
  );
  const submitNew = () => navigate("/new");
  const valid =
    /^0x[a-fA-F0-9]{64}$/.test(form[0]) &&
    !/^0x0+$/.test(form[0]) &&
    form.slice(1, 5).every((x) => isAddress(x) && x !== zeroAddress) &&
    new Set([...form.slice(1, 5), account].map((x) => x?.toLowerCase())).size === 5 &&
    form.slice(5).every((x) => /^\d{1,6}$/.test(x) && Number(x) > 0) &&
    Number(form[6]) >= Number(form[5]);
  const items = events.map((x) => ({
    title: x.title,
    date: "Block " + x.block,
    url: explorer + "/tx/" + x.hash,
  }));
  const details = deal && (
    <section className="paper side">
      <h3>Public terms</h3>
      <Row name="Cutoff" value={date(deal.cutoff)} />
      <Row name="Due" value={date(deal.due)} />
      {deal.people.map((a, i) => (
        <div key={a} className="between">
          <span>{roles[i]}</span>
          {link(a)}
        </div>
      ))}
      <p>One lot is 100 cUSDCMock. Funding costs 98 per lot, in A, B, C order. Times are UTC.</p>
    </section>
  );
  return (
    <Frame
      strip={strip}
      menu={<a href="#/demo">Guided example</a>}
      register={() => navigate()}
      profile={profile}
      isPublic={pub}
      record={record}
    >
      <div role="status">
        {!pub && notice && <p className="notice">{notice}</p>}
        {error && <p className="error">{error}</p>}
        {wrong && <p className="error">Switch to BSC testnet before continuing.</p>}
        {!pub && pending && (
          <a href={explorer + "/tx/" + pending} target="_blank" rel="noreferrer">
            Waiting for receipt · {short(pending)} ↗
          </a>
        )}
      </div>
      {!checked && !deal ? (
        <p>Reading public records…</p>
      ) : deal ? (
        <>
          <Heading
            id={short(deal.address)}
            title={
              pub
                ? "Public record"
                : role >= 2
                  ? "Your funding request"
                  : role === 1
                    ? "Financing statement"
                    : "Payable"
            }
            badge={pub ? undefined : badgeFor(role, deal.phase, fig, deal.submitted[role])}
            register={() => navigate()}
            record={pub ? undefined : record}
            meta={<>Payment due {date(deal.due)}</>}
          />
          {pub ? (
            <div className="grid public">
              <Paper title="Confirmed activity" asset={false}>
                <Timeline items={items} />
                <p>
                  Through block {String(deal.height)} on chain 97. Submitting repayment does not establish
                  that funds were credited.
                </p>
                <details>
                  <summary>Encrypted references</summary>
                  {handles.map((h) => (
                    <code key={h}>{h}</code>
                  ))}
                </details>
                <details>
                  <summary>Contracts and ABI</summary>
                  <div>Registry {factory && link(factory)}</div>
                  <div>Vault {link(deal.address)}</div>
                  <div>Token {link(token)}</div>
                  <a href="/contracts/Vault.sol">Vault source</a> · <a href="/contracts/Vault.json">ABI</a>
                </details>
              </Paper>
              <aside className="action">
                <h3>What stays public</h3>
                <p>
                  Addresses, order, timing, approvals and encrypted references are visible. Fixed prices and
                  public wraps can reveal bounds.
                </p>
              </aside>
              {details}
            </div>
          ) : (
            <>
              {!account || wrong || role < 0 ? (
                <Paper title="Private statement" asset={false}>
                  <p>
                    {account && !wrong
                      ? "This account has no role here."
                      : "Connect a participating wallet to continue."}
                  </p>
                  {wallet}
                </Paper>
              ) : (
                <Statement
                  key={role + "-" + revision + "-" + !!fig}
                  role={role}
                  phase={deal.phase}
                  submitted={deal.submitted[role]}
                  orders={deal.orders}
                  expired={deal.now >= deal.cutoff}
                  due={deal.now >= deal.due}
                  attempts={events.filter((x) => x.title === "Repayment submitted").length}
                  fig={fig}
                  items={items}
                  record={() => navigate(publicPath(deal.address))}
                  review={ask}
                  read={read}
                  approved={approved}
                  locked={blocks}
                />
              )}
              {details}
            </>
          )}
        </>
      ) : (
        <>
          <Heading
            id="CHAIN 97"
            title={pub ? "Public record" : create ? "New payable" : "Testnet workspace"}
            meta="BNB Smart Chain · Test assets only"
          />
          {!factory ? (
            <div className="grid public">
              <Paper title="Try confidential financing" asset={false}>
                <p>
                  Headroom hasn’t been deployed on this testnet yet. Use the guided example to finance a
                  sample invoice, switch roles and follow a repayment. No wallet needed.
                </p>
                <p className="muted">
                  Connect a test wallet to check encryption in your browser against the sponsor’s token. This
                  read-only check moves no tokens.
                </p>
                {!pub && (
                  <a href="#/demo" className="outline demo-return">
                    Try the guided example <Icon />
                  </a>
                )}
                {!pub && account && !wrong && (
                  <button
                    className="primary"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(async (w, a, current) => {
                        say("Encrypting on this device");
                        const ms = await (await import("./webCrypto")).checkEncryption(w, a);
                        if (current())
                          say(
                            "Both inputs were accepted by read-only token calls. Encryption took " +
                              ms +
                              " ms. No transaction submitted.",
                          );
                      })
                    }
                  >
                    Check encryption <Icon />
                  </button>
                )}
                {!pub && <Evidence />}
              </Paper>
              <aside className="action">
                <h3>Test asset</h3>
                <p>cUSDCMock · ERC-7984</p>
                {link(token)}
                <hr />
                <h3>Vault contract</h3>
                <div className="source-links">
                  <a href="/contracts/Vault.sol">
                    Source <Icon name="external" />
                  </a>
                  <a href="/contracts/Vault.json">
                    ABI <Icon name="external" />
                  </a>
                </div>
              </aside>
            </div>
          ) : create ? (
            same(buyer, account) && !wrong ? (
              <section className="paper form">
                <h2>Register a payable</h2>
                <p>
                  Use the same opaque 32-byte key from your controlled register for every retry. Never enter
                  an invoice number. Public terms cannot be edited.
                </p>
                {[
                  "Stable payable key",
                  "Supplier address",
                  "Desk A",
                  "Desk B",
                  "Desk C",
                  "Close after (minutes)",
                  "Payment due after (minutes)",
                ].map((k, i) => (
                  <label key={k}>
                    {k}
                    <input
                      autoComplete="off"
                      value={form[i]}
                      onChange={(e) => edit(form.map((x, j) => (i === j ? e.target.value : x)))}
                    />
                  </label>
                ))}
                <button
                  className="primary"
                  type="button"
                  disabled={!valid || blocks}
                  onClick={() => ask({ kind: "create" })}
                >
                  Review registration
                  <Icon />
                </button>
              </section>
            ) : (
              <p>Connect the registered buyer wallet to create a payable.</p>
            )
          ) : (
            <>
              <Register
                entries={rows}
                create={!pub && same(buyer, account) && !wrong ? submitNew : undefined}
              />
              <label>
                Open public record by vault address
                <input value={lookup} onChange={(e) => look(e.target.value)} />
              </label>
              <button
                type="button"
                className="outline"
                disabled={!isAddress(lookup)}
                onClick={() => navigate(publicPath(lookup as Address))}
              >
                Open record
              </button>
            </>
          )}
        </>
      )}
      <footer>
        <button
          type="button"
          onClick={() => {
            hide();
            fail("");
            refresh((r) => r + 1);
          }}
          disabled={busy}
        >
          Refresh record
        </button>
        {factory && link(factory)}
        <a href="#/demo">Back to guided example</a>
      </footer>
      {review && account && factory && (deal || review.kind === "create") && (
        <ReviewDialog
          live
          review={review}
          source={review.kind === "withdraw" ? (deal?.address ?? factory) : account}
          destination={
            review.kind === "withdraw"
              ? account
              : review.kind === "create"
                ? factory
                : review.kind === "approve" || review.kind === "revoke"
                  ? token
                  : (deal?.address ?? factory)
          }
          close={() => ask(undefined)}
          commit={commit}
        >
          {review.kind === "approve" && (
            <>
              <Row name="Operator" value={deal?.address} />
              <Row name="Expires" value="10 minutes after latest block" />
            </>
          )}
          {review.kind === "create" && (
            <>
              {form.map((x, i) => (
                <Row
                  key={String(i) + x}
                  name={["Key", "Supplier", "Desk A", "Desk B", "Desk C", "Cutoff (min)", "Due (min)"][i]}
                  value={x}
                />
              ))}
            </>
          )}
          {review.kind === "confirm" && details}
        </ReviewDialog>
      )}
    </Frame>
  );
}
const dealUnit = 1000000n;
