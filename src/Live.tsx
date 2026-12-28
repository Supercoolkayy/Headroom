import Evidence from "./Evidence";
import Comparison from "./Comparison";
import probeCheck from "../evidence/probe-live.json";
import { Probe } from "./generated/Probe";
import "./live.css";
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
import {
  activity,
  receiptHistory,
  privateRead,
  terms,
  references,
  type Entries,
  type Terms,
} from "./bookchain";
import {
  Frame,
  Heading,
  Icon,
  Modal,
  Register,
  Timeline,
  ReviewDialog,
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
const publishedRuns = ["Capacity test", "Exact fit", "Short payment"];
const navigate = (suffix = "") => {
  location.hash = root + suffix;
};
const date = (n: number) => new Date(n * 1000).toISOString().slice(0, 19).replace("T", " ") + "\u00a0UTC";
const link = (a: Address) => (
  <a href={explorer + "/address/" + a} rel="noreferrer" target="_blank">
    {short(a)} ↗
  </a>
);
function problem(e: unknown) {
  const s = String(e);
  if (!navigator.onLine) return "Offline. Reconnect before continuing.";
  if (/reject|denied by user|4001/i.test(s))
    return "The wallet declined. Review the details before trying again.";
  if (/Unrecognized payable/.test(s))
    return "This vault is outside the Headroom register. Check the address or choose a different payable.";
  if (/Invalid network|Unsupported asset/.test(s))
    return "Check the testnet registry and asset configuration, then refresh the record.";
  if (/Duplicate/i.test(s))
    return "This payable already exists. Find it in Receivables using its vault address.";
  if (/operator expired|ApprovalRequired/i.test(s))
    return "Operator approval expired. Refresh the record, then authorize the vault again.";
  if (/not.?allowed|denied|entitled|permission|unauthor/i.test(s))
    return "Access denied. Use the wallet assigned to this invoice to read your amounts.";
  if (/timeout|timed out|relayer/i.test(s))
    return "The network or relayer timed out. Check your connection and refresh the record.";
  if (/insufficient funds|^Error: gas$/i.test(s))
    return "You need test tBNB to pay the network fee. Fund the test wallet before continuing.";
  if (/revert/i.test(s))
    return "The contract rejected this action. Refresh the record, then check the cutoff, permissions and balance.";
  if (/gas/i.test(s))
    return "Check your test tBNB balance and the transaction limit, then refresh the record.";
  return "Could not complete this request. Check the network and wallet, then refresh the record.";
}
function publicPath(a: Address) {
  return "/public/" + a;
}
const labels = [
  "Stable payable key",
  "Supplier address",
  "Desk A",
  "Desk B",
  "Desk C",
  "Close after (minutes)",
  "Payment due after (minutes)",
];
const afterReview: Record<Review["kind"], string> = {
  create: "After confirmation, reconnect as the buyer to approve the invoice amount.",
  propose: "The supplier will check the amount before opening funding.",
  confirm: "Each desk can then add funds and submit one request.",
  approve: "Once confirmed, read your amounts again and review the deposit.",
  revoke: "Future deposits will require a fresh approval.",
  request: "After processing, read your private amounts to see your result.",
  deposit: "After confirmation, read your amounts to see how much reached the vault.",
  close: "Each participant can read their own result after processing.",
  settle: "After confirmation, check your private statement to verify the credit.",
  withdraw: "After confirmation, check the balance in your wallet.",
  cancel: "Each funder can then recover any remaining deposit.",
};

function checkTerms(fields: string[], buyer?: Address) {
  return fields.map((value, index) => {
    if (!value) return "Complete this field.";
    if (index === 0)
      return /^0x[a-fA-F0-9]{64}$/.test(value) && !/^0x0+$/.test(value)
        ? ""
        : "Use 0x followed by 64 hexadecimal digits. The key cannot be all zeros.";
    if (index < 5) {
      if (!isAddress(value) || value === zeroAddress) return "Enter a valid, nonzero wallet address.";
      if (same(value, buyer)) return "This address belongs to the buyer. Choose another wallet.";
      if (fields.slice(1, index).some((other) => value.toLowerCase() === other.toLowerCase()))
        return "Each role needs a different wallet.";
      return "";
    }
    if (!/^\d{1,6}$/.test(value) || Number(value) < 1) return "Use 1 to 999,999 whole minutes.";
    return index === 6 && Number(value) < Number(fields[5])
      ? "Payment must be due at or after the funding cutoff."
      : "";
  });
}

function Resources() {
  return (
    <section className="paper live-resources">
      <h3>Testnet resources</h3>
      <div className="between">
        <span>cUSDCMock token</span>
        {link(token)}
      </div>
      {["Vault", "Registry"].map((name) => (
        <div className="between" key={name}>
          <span>{name}</span>
          <div className="source-links">
            <a href={"/contracts/" + name + ".sol"} aria-label={name + " source"}>
              Source <Icon name="external" />
            </a>
            <a href={"/contracts/" + name + ".json"} aria-label={name + " ABI"}>
              ABI <Icon name="external" />
            </a>
          </div>
        </div>
      ))}
    </section>
  );
}
export default function Live({ path }: { path: string[] }) {
  const pub = path[0] === "public",
    create = path[0] === "new",
    compare = path[0] === "compare";
  const target = path[1] && isAddress(path[1]) ? path[1] : undefined;
  const [factory, setFactory] = useState<Address>();
  const [example, setExample] = useState<Address>();
  const [proof, setProof] = useState(false);
  const [runIndex, setRunIndex] = useState(-1);
  const [trialKey, resetTrial] = useState(0);
  const [confirmedProbe, setConfirmedProbe] = useState<{ hash: Hex; from: Address }>();
  const [checked, ready] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [registerInfo, showRegisterInfo] = useState(false);
  const [rows, setRows] = useState<Entry[]>([]);
  const [deal, setDeal] = useState<Terms>();
  const [events, feed] = useState<Entries>([]);
  const [historyLabel, setHistoryLabel] = useState("");
  const [historyError, setHistoryError] = useState(false);
  const [handles, refs] = useState<Hex[]>([]);
  const [account, accountSet] = useState<Address>();
  const [wrong, network] = useState(false);
  const [buyer, setBuyer] = useState<Address>();
  const [fig, show] = useState<Figures>();
  const [approved, operator] = useState(false);
  const [pending, mark] = useState<Hex | undefined>(() =>
    pub ? undefined : (localStorage.getItem("headroom.pending") as Hex) || undefined,
  );
  const [notice, say] = useState("");
  const [error, fail] = useState("");
  const [busy, lock] = useState(false);
  const [review, ask] = useState<Review>();
  const [revision, refresh] = useState(0);
  const [lookup, look] = useState("");
  const [form, edit] = useState<string[]>(["", "", "", "", "", "60", "120"]);
  const [touched, setTouched] = useState<number[]>([]);
  const feedback = useRef<HTMLDivElement>(null);
  const fence = useRef(new SessionFence());
  const role = deal?.people.findIndex((a) => same(a, account)) ?? -1;
  const hide = useCallback(() => {
    fence.current.hide();
    resetTrial((k) => k + 1);
    show(undefined);
    ask(undefined);
    edit(["", "", "", "", "", "60", "120"]);
    setTouched([]);
  }, []);
  const clear = useCallback(() => {
    fence.current.reset();
    hide();
    accountSet(undefined);
    setConfirmedProbe(undefined);
    operator(false);
    network(false);
    setConnecting(false);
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
      setLoadError("");
      const info = await (await fetch("/deployment.json", { cache: "no-store" })).json();
      if (!active) return;
      if (info.chainId !== 97 || (info.factory !== null && !isAddress(info.factory)))
        throw Error("Invalid network");
      if (!info.factory) {
        setProof(false);
        setFactory(undefined);
        setBuyer(undefined);
        setExample(undefined);
        setDeal(undefined);
        setRows([]);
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
      const published =
        same(info.probe, probeCheck.address as Address) &&
        info.receipts?.some(
          (r: { hash: string; label: string }) => r.hash === probeCheck.hash && r.label === "compare",
        );
      setProof(!!published);
      const runFor = (a: Address) =>
        published && Array.isArray(info.vaults) ? info.vaults.findIndex((v: Address) => same(v, a)) : -1;
      setExample(isAddress(info.exampleVault) ? info.exampleVault : undefined);
      if (target) {
        setRunIndex(runFor(target));
        const t = await terms(p, address, target);
        if (!active) return;
        const history = async () => {
          const indexed = await receiptHistory(p, t, info);
          if (indexed)
            return {
              ...indexed,
              disclosure: "Confirmed test run. Later transactions are outside this record.",
            };
          const logs = publicReader("https://bsc-testnet-rpc.publicnode.com");
          if ((await logs.getChainId()) !== 97) throw Error("Invalid network");
          const latest = await logs.getBlockNumber();
          // biome-ignore lint/complexity/useMathMinMax: Math.min cannot operate on bigint block numbers.
          const height = latest < t.height ? latest : t.height;
          if (height < t.created) throw Error("Record still indexing");
          const start = height - t.created > 11999n ? height - 11999n : t.created;
          return {
            events: await activity(logs, { ...t, created: start, height }),
            height,
            disclosure: start > t.created ? "Recent activity from block " + String(start) + "." : "",
          };
        };
        const [record, values] = await Promise.all([
          history().catch(() => undefined),
          pub ? references(p, target) : [],
        ]);
        if (active) {
          setDeal(t);
          feed(record?.events ?? []);
          setHistoryError(!record);
          setHistoryLabel(
            record ? "Through block " + record.height + " on chain 97. " + record.disclosure : "",
          );
          refs(values);
        }
      } else if (!create && !pub && !compare) {
        const count = Number(await reg.read.count());
        const list: Entry[] = [];
        for (let i = count - 1; i >= 0 && active; i--) {
          const a = await reg.read.vaults([BigInt(i)]);
          const t = await terms(p, address, a);
          list.push({
            id: a,
            other: published
              ? (publishedRuns[runFor(a)] ?? "Other test") + "\n" + short(t.people[1])
              : short(t.people[1]),
            due: date(t.due),
            stage: badgeFor(-1, t.phase),
            select: () => navigate(account && !wrong ? "/deal/" + a : publicPath(a)),
          });
        }
        if (active) setRows(list);
      }
      if (active) ready(true);
    }
    load().catch((e) => {
      if (active) {
        ready(true);
        setLoadError(problem(e));
      }
    });
    return () => {
      active = false;
    };
  }, [revision, target, create, pub, compare, account, wrong]);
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
          if (same(r.to ?? undefined, probeCheck.address as Address)) {
            setConfirmedProbe({ hash: r.transactionHash, from: r.from });
            say("Comparison confirmed. Choose Read my minimum in Try encryption with the same test wallet.");
          } else say("Confirmed. Read your private amounts to check the result.");
          const created = parseEventLogs({ abi: Registry, eventName: "Created", logs: r.logs })[0];
          if (created) navigate("/deal/" + created.args.vault);
        } else {
          say("");
          fail("Transaction reverted. The contract did not apply your changes. Test gas may still be spent.");
        }
        refresh((n) => n + 1);
      })
      .catch(() => {
        if (active) {
          say("");
          fail(
            "The receipt is still unconfirmed. Open the explorer and refresh this record. Further transactions are paused.",
          );
        }
      });
    return () => {
      active = false;
    };
  }, [pending, revision, pub, hide]);
  useEffect(() => {
    if (notice || error || wrong || pending || loadError)
      feedback.current?.scrollIntoView({ block: "nearest" });
  }, [notice, error, wrong, pending, loadError]);
  async function connect() {
    if (connecting || pub) return;
    const provider = injected();
    if (!provider) {
      fail(
        "No browser wallet detected. Open this page in a wallet browser or enable your wallet extension. You can explore the guided example without one.",
      );
      return;
    }
    fail("");
    say("");
    setConnecting(true);
    try {
      if (wrong) {
        await provider.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x61" }] });
        clear();
        say("Reconnect your test wallet to continue.");
        return;
      }
      const [a] = await provider.request({ method: "eth_requestAccounts" });
      const chain = await provider.request({ method: "eth_chainId" });
      const current = await provider.request({ method: "eth_accounts" });
      if (!same(current[0], a)) {
        clear();
        fail("Choose a wallet account and reconnect to continue.");
        return;
      }
      hide();
      network(Number(chain) !== 97);
      accountSet(a);
      say("");
    } catch (e) {
      fail(problem(e));
    } finally {
      setConnecting(false);
    }
  }
  async function sameWallet(w: WalletClient, who: Address, current: () => boolean) {
    if (!current()) return false;
    if ((await w.getChainId()) === 97 && same((await w.getAddresses())[0], who)) return current();
    if (current()) {
      clear();
      fail("Your wallet changed. Reconnect the participating account on BSC testnet.");
    }
    return false;
  }
  async function run(fn: (wallet: WalletClient, who: Address, current: () => boolean) => Promise<void>) {
    const provider = injected();
    if (!account || busy || wrong) return;
    if (!provider) {
      clear();
      fail("No browser wallet detected. Reconnect your test wallet to continue.");
      return;
    }
    const { current, sameAccount } = fence.current.ticket();
    const w = createWalletClient({ chain: bscTestnet, account, transport: custom(provider) });
    lock(true);
    fail("");
    say("Checking the connected wallet…");
    try {
      if (await sameWallet(w, account, current)) await fn(w, account, current);
    } catch (e) {
      if (current()) {
        say("");
        fail(problem(e));
      }
    } finally {
      if (sameAccount()) lock(false);
    }
  }
  function checkAccess() {
    if (!buyer || !proof || !registerView) return;
    run(async (w, who, current) => {
      const address = probeCheck.address as Address;
      const h = await p.readContract({ address, abi: Probe, functionName: "minimum", args: [buyer] });
      const { browserSession } = await import("./webCrypto");
      if (!current()) return;
      const s = browserSession(w);
      try {
        say("Sign a read permit for the comparison contract in your wallet. No funds move.");
        await s.sdk.permits.grantPermit([address]);
        if (!current()) return;
        let outcome: string;
        try {
          const [value] = await s.decrypt(address, [h]);
          if (!same(who, buyer) || value !== 4n) throw Error("Unexpected comparison result");
          outcome = "Access confirmed. The buyer decrypted the expected comparison result.";
        } catch (error) {
          if (same(who, buyer) || (error as { code?: string })?.code !== "NOT_ENTITLED") throw error;
          outcome = "Access denied as expected. This wallet cannot read the buyer’s comparison result.";
        }
        if (await sameWallet(w, who, current)) say(outcome);
      } finally {
        s.sdk.dispose();
      }
    });
  }
  function read() {
    if (fig) {
      hide();
      say("");
      return;
    }
    if (!deal || !factory) return;
    run(async (w, _, current) => {
      say("Reading your result. Sign any requested read permits in your wallet to see your private amounts.");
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
          say("Only your wallet’s permitted amounts are shown. Use Hide amounts when finished.");
        }
      } finally {
        s.sdk.dispose();
      }
    });
  }
  const blocks = busy || !!pending;
  function remember(hash: Hex) {
    mark(hash);
    localStorage.setItem("headroom.pending", hash);
  }
  function commit() {
    const r = review;
    if (!r || pending || !factory) return;
    ask(undefined);
    run(async (w, who, current) => {
      say("Checking the network and test gas balance…");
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
      if (!current()) return;
      say("Estimating the network fee…");
      const gas = await p.estimateGas({ account: who, to, data });
      if (!(await sameWallet(w, who, current)) || !current()) return;
      say("Confirm in wallet");
      const hash = await w.sendTransaction({
        chain: bscTestnet,
        account: who,
        to,
        data,
        gas: (gas * 12n) / 10n,
      });
      if (current()) {
        hide();
        say("Waiting for network");
      }
      remember(hash);
    });
  }
  const goPublic = factory && !loadError ? (target ?? example) : undefined;
  const record = goPublic
    ? () => {
        if (pub && target) document.querySelector<HTMLElement>(".live-activity")?.focus();
        else navigate(publicPath(goPublic));
      }
    : undefined;
  const registerView = !create && !pub && !path[0];
  const goRegister = () => {
    if (!registerView) navigate();
    else if (loadError || !checked) reload();
    else if (!factory) showRegisterInfo(true);
    else document.querySelector<HTMLInputElement>(".register-paper input[type=search]")?.focus();
  };
  const reload = () => {
    hide();
    fail("");
    say("");
    refresh((r) => r + 1);
  };
  const checking = !checked || busy;
  const walletAction = (
    <button
      type="button"
      className="primary"
      disabled={connecting}
      onClick={account && !wrong ? clear : connect}
    >
      {connecting
        ? "Check your wallet"
        : wrong
          ? "Use BSC testnet"
          : account
            ? "Disconnect wallet"
            : "Connect test wallet"}{" "}
      <Icon />
    </button>
  );
  const strip = (
    <>
      <strong className="live-chain">
        <span className="guide-marker" aria-hidden="true" />
        BSC testnet · 97
      </strong>
      <div className="between testnet">
        {!pub && (
          <button type="button" disabled={connecting} onClick={account && !wrong ? clear : connect}>
            {wrong ? "Switch network" : account ? "Disconnect" : "Connect wallet"}
          </button>
        )}
        <a href="#/demo">
          Guided example <Icon />
        </a>
      </div>
    </>
  );
  const profile = (
    <span>
      {pub ? "Public view" : account ? short(account) : "Testnet"}
      <small>
        {pub
          ? "Read only"
          : wrong
            ? "Wrong network"
            : (roles[role] ?? (same(account, buyer) ? "Buyer" : account ? "Connected" : "Workspace"))}
      </small>
    </span>
  );
  const issues = checkTerms(form, account);
  const valid = !issues.some(Boolean);
  const field = (i: number) => {
    const invalid = issues[i] && (form[i] || touched.includes(i));
    return (
      <label key={labels[i]}>
        {labels[i]}
        <input
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          required
          spellCheck={false}
          inputMode={i < 5 ? "text" : "numeric"}
          placeholder={i === 0 ? "0x… 32-byte key" : i < 5 ? "0x… Wallet address" : ""}
          value={form[i]}
          aria-invalid={!!invalid}
          aria-describedby={invalid ? "issue-" + i : undefined}
          onBlur={() => {
            if (!touched.includes(i)) setTouched([...touched, i]);
          }}
          onChange={(e) => edit(form.map((x, j) => (i === j ? e.target.value.trim() : x)))}
        />
        {invalid && (
          <small className="attention" id={"issue-" + i}>
            {issues[i]}
          </small>
        )}
      </label>
    );
  };
  const items = events.map((x) => ({
    title: x.title,
    date: "Block " + x.block,
    url: explorer + "/tx/" + x.hash,
  }));
  const details = deal && (
    <section className="paper live-terms">
      <h3>Public terms</h3>
      <div className="live-columns">
        <div>
          <Row name="Funding cutoff" value={date(deal.cutoff)} />
          <Row name="Payment due" value={date(deal.due)} />
          <p className="muted">
            Desks pay 98 cUSDCMock for each 100 of invoice value. The vault checks A, then B, then C.
          </p>
        </div>
        <div>
          {deal.people.map((a, i) => (
            <div key={a} className="between">
              <span>{roles[i]}</span>
              {link(a)}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
  const access = (setup: boolean) => (
    <aside className="action live-action">
      <h3>
        <Icon name="lock" /> {setup ? "Buyer access" : "Private statement"}
      </h3>
      <p>
        {wrong
          ? "Switch to BSC testnet, then reconnect your test wallet."
          : account
            ? "This account has no role here. Disconnect and choose a participating wallet."
            : setup
              ? "Connect the registered buyer wallet to create a payable."
              : "Connect a participating wallet. You can review the terms before signing a permit to read your amounts."}
      </p>
      {walletAction}
    </aside>
  );
  const openLookup = () => {
    if (isAddress(lookup) && lookup !== zeroAddress) navigate(publicPath(lookup));
  };
  const lookupForm = (
    <form
      className="paper live-lookup"
      onSubmit={(e) => {
        e.preventDefault();
        openLookup();
      }}
    >
      <div>
        <label htmlFor="vault-address">Open public record by vault address</label>
        <p>Anyone can check activity on BSC testnet without a wallet.</p>
      </div>
      <input
        id="vault-address"
        value={lookup}
        autoComplete="off"
        spellCheck={false}
        placeholder="0x… Vault address"
        onChange={(e) => look(e.target.value.trim())}
        aria-invalid={!!lookup && (!isAddress(lookup) || lookup === zeroAddress)}
        aria-describedby={
          lookup && (!isAddress(lookup) || lookup === zeroAddress) ? "vault-issue" : undefined
        }
      />
      <button type="submit" className="outline" disabled={!isAddress(lookup) || lookup === zeroAddress}>
        Open record <Icon />
      </button>
      {lookup && (!isAddress(lookup) || lookup === zeroAddress) && (
        <small className="attention" id="vault-issue">
          Use a valid BSC vault address beginning with 0x.
        </small>
      )}
    </form>
  );
  const unavailable = (
    <div className="live-layout">
      <section className="paper live-entry">
        <span className="live-heading">{pub ? "Read only" : "Deployment pending"}</span>
        <h2>
          {pub ? (
            <>
              No confirmed activity <em>yet.</em>
            </>
          ) : (
            <>
              Explore a sample <em>invoice.</em>
            </>
          )}
        </h2>
        <p>
          {pub
            ? "This build has no testnet registry. A public record needs a registered vault before it can show confirmed activity."
            : "Headroom hasn’t been deployed on this testnet yet. In the guided example, you can finance an invoice, switch roles and see how one payment is split."}
        </p>
        {!pub && (
          <a href="#/demo" className="outline demo-return">
            Try the guided example <Icon />
          </a>
        )}
        {!pub && <Evidence />}
        {pub && (
          <button type="button" className="outline" onClick={goRegister}>
            Open testnet workspace <Icon />
          </button>
        )}
      </section>
      <div className="live-rail">
        {!pub && (
          <aside className="action live-action">
            <h3>
              <Icon name="lock" /> Try browser encryption
            </h3>
            <p>
              {wrong
                ? "Switch your wallet to BSC testnet and reconnect to run the check."
                : account
                  ? "Headroom will encrypt two test values on this device and check them against the test token."
                  : "Connect a test wallet to check whether the test token accepts two values encrypted in this browser."}
            </p>
            {account && !wrong ? (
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
                {busy ? "Checking encryption…" : "Check encryption"} <Icon />
              </button>
            ) : (
              walletAction
            )}
            <small>Read-only check · No gas or token transfer</small>
          </aside>
        )}
        <Resources />
      </div>
    </div>
  );
  const registration = (
    <div className="live-layout">
      <form
        className="paper live-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (valid && !blocks) ask({ kind: "create" });
        }}
      >
        <fieldset>
          <legend>
            <span>01</span>Identify the invoice
          </legend>
          <p>
            Use the same random key from your register on every retry. This key becomes public. Never enter an
            invoice number or a private key.
          </p>
          {field(0)}
        </fieldset>
        <fieldset>
          <legend>
            <span>02</span>Assign participants
          </legend>
          <p>Each participant needs a separate test wallet. The order of the desks fixes their priority.</p>
          <div className="live-addresses">{[1, 2, 3, 4].map(field)}</div>
        </fieldset>
        <fieldset>
          <legend>
            <span>03</span>Set the deadlines
          </legend>
          <p>
            Both intervals start from the latest block time when you continue to your wallet. Allow time for
            all participants to act.
          </p>
          <div className="live-columns">
            {field(5)}
            {field(6)}
          </div>
        </fieldset>
        <button className="primary" type="submit" disabled={!valid || blocks}>
          Review registration <Icon />
        </button>
        {!valid && <small>Complete all seven fields to review the terms.</small>}
      </form>
      <aside className="action live-action">
        <h3>After registration</h3>
        <p>
          You’ll approve the encrypted invoice amount in the new vault. The supplier then checks the terms and
          opens funding.
        </p>
        <small>The wallets, order and deadlines are permanent.</small>
      </aside>
    </div>
  );
  const payer = same(buyer, account) && !wrong;
  const pageTitle = pub
    ? "Public record"
    : create
      ? "New payable"
      : path[0]
        ? "Invoice vault"
        : "Testnet workspace";
  return (
    <Frame
      strip={strip}
      menu={
        <>
          <a href="#/demo">Guided example</a>
          <a href="#/judges">Judge walkthrough</a>
          <a href="#/privacy-lab">Privacy Lab</a>
          {proof && !compare && <a href="#/testnet/compare">Try encryption</a>}
        </>
      }
      register={goRegister}
      profile={profile}
      isPublic={pub}
      inRegister={registerView && !!factory}
      record={record}
    >
      <div role="status" className="live-feedback" ref={feedback}>
        {!pub && !error && (connecting || notice) && (
          <p className="notice">{connecting ? "Continue in your wallet." : notice}</p>
        )}
        {error && <p className="error">{error}</p>}
        {wrong && !connecting && (
          <p className="wait">
            Switch to BSC testnet before continuing. Choose Switch network in the top bar.
          </p>
        )}
        {!pub && pending && (
          <div className="live-pending">
            <span>Wait for two confirmations before sending another transaction.</span>
            <a href={explorer + "/tx/" + pending} target="_blank" rel="noreferrer">
              Waiting for receipt · {short(pending)} ↗
            </a>
          </div>
        )}
      </div>
      {!checked ? (
        <p className="wait" role="status">
          Reading public records…
        </p>
      ) : loadError ? (
        <>
          <Heading title={pageTitle} id="CHAIN 97" meta="BNB Smart Chain · Test assets only" />
          <section className="paper live-empty" role="alert">
            <h2>Couldn’t load this record</h2>
            <p>{loadError}</p>
            <button type="button" className="outline" onClick={reload}>
              Try again <Icon />
            </button>
          </section>
          {factory && (target || pub) && lookupForm}
        </>
      ) : !factory ? (
        <>
          <Heading title={pageTitle} id="CHAIN 97" meta="BNB Smart Chain · Test assets only" />
          {unavailable}
        </>
      ) : compare ? (
        <>
          <Heading
            id="BSC testnet · 97"
            title="Try private computation"
            meta="Check an invoice permission for free or compare two numbers with test gas."
            register={goRegister}
          />
          {proof && example && buyer ? (
            <Comparison
              key={trialKey}
              client={p}
              buyer={buyer}
              invoice={example}
              registry={factory}
              account={!wrong ? account : undefined}
              walletAction={walletAction}
              connect={connect}
              connecting={connecting}
              wrong={wrong}
              locked={blocks}
              run={run}
              sameWallet={sameWallet}
              say={say}
              fail={fail}
              remember={remember}
              receipt={same(confirmedProbe?.from, account) ? confirmedProbe?.hash : undefined}
            />
          ) : (
            <section className="paper live-empty">
              <h2>Comparison unavailable</h2>
              <p>This deployment doesn’t include the reference comparison contract.</p>
              <a href="#/testnet">
                Open the register <Icon />
              </a>
            </section>
          )}
        </>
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
            register={goRegister}
            record={pub ? undefined : record}
            meta={
              <>
                {publishedRuns[runIndex] && publishedRuns[runIndex] + " · "}Payment due {date(deal.due)}
              </>
            }
          />
          {pub ? (
            <div className="live-layout">
              <section className="paper live-activity" tabIndex={-1}>
                <div className="between paper-title">
                  <h2>Confirmed activity</h2>
                  <small>Read only</small>
                </div>
                {historyError ? (
                  <p role="alert">
                    The event history is temporarily unavailable. Refresh the record or check the vault on
                    BscScan.
                  </p>
                ) : (
                  <>
                    <p className="muted">{historyLabel} Follow any event to view its transaction.</p>
                    {items.length ? (
                      <Timeline items={items} />
                    ) : (
                      <p>No invoice events in this block range.</p>
                    )}
                  </>
                )}
                <p>
                  A repayment event shows that someone submitted a payment. Only a private statement can
                  confirm a credit.
                </p>
                <details>
                  <summary>Encrypted references</summary>
                  <p className="muted">
                    These references identify encrypted values. Only participants with permission can read the
                    values.
                  </p>
                  {handles.length ? handles.map((h) => <code key={h}>{h}</code>) : <p>No references yet.</p>}
                </details>
                <details>
                  <summary>Contracts and ABI</summary>
                  <div className="between">Registry {link(factory)}</div>
                  <div className="between">Vault {link(deal.address)}</div>
                  <div className="between">Token {link(token)}</div>
                  <div className="source-links">
                    <a href="/contracts/Vault.sol">Vault source</a>
                    <a href="/contracts/Vault.json">ABI</a>
                    {publishedRuns[runIndex] && (
                      <a
                        href={"https://repo.sourcify.dev/97/" + deal.address}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Verify on Sourcify ↗
                      </a>
                    )}
                  </div>
                </details>
              </section>
              <div className="live-rail">
                <aside className="action live-action">
                  <h3>
                    <Icon name="lock" /> What stays public
                  </h3>
                  <p>
                    Anyone can see addresses, timing, order, approvals and encrypted references. The fixed
                    price and public token wrapping can give clues about amounts.
                  </p>
                  <button className="primary" type="button" onClick={() => navigate("/deal/" + deal.address)}>
                    Open private workspace <Icon />
                  </button>
                  <small>Only participating wallets can read amounts.</small>
                </aside>
                {publishedRuns[runIndex] && (
                  <section className="paper live-access-links">
                    <h3>Who can read this?</h3>
                    <a href={"#/privacy-lab/" + runIndex}>
                      Verify permissions <Icon />
                    </a>
                    {runIndex === 0 && (
                      <a href="#/testnet/compare">
                        Test a wallet’s access <Icon />
                      </a>
                    )}
                  </section>
                )}
                {details}
              </div>
            </div>
          ) : !account || wrong || role < 0 ? (
            <div className="live-layout">
              {details}
              {access(false)}
            </div>
          ) : (
            <>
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
                items={
                  items.length
                    ? items
                    : [
                        {
                          title: historyError ? "Activity unavailable" : "No events in this range",
                          date: historyError ? "Refresh the record" : historyLabel,
                          waiting: true,
                        },
                      ]
                }
                record={() => navigate(publicPath(deal.address))}
                review={ask}
                read={read}
                approved={approved}
                locked={blocks}
              />
              {details}
            </>
          )}
        </>
      ) : registerView ? (
        <>
          <div className="live-shortcuts">
            <a href="#/judges">
              <Icon name="book" /> Judge walkthrough
            </a>
            <a href="#/privacy-lab">
              <Icon name="lock" /> Privacy Lab
            </a>
            {proof && (
              <a href="#/testnet/compare">
                Try encryption <Icon />
              </a>
            )}
          </div>
          <Register entries={rows} create={payer ? () => navigate("/new") : undefined} />
          {example && (
            <section className="paper live-proof">
              <div className="proof-guide">
                <div>
                  <span className="live-heading">BNB Smart Chain · Test assets</span>
                  <h2>
                    Follow the <em>invoice.</em>
                  </h2>
                  <p>
                    Trace each request, batch and repayment in the public record. Amounts stay encrypted.
                    Connect a participating wallet to read its statement.
                  </p>
                </div>
                <a className="primary" href={root + publicPath(example)}>
                  View first public record <Icon />
                </a>
              </div>
              {proof && (
                <details className="proof-check">
                  <summary>
                    <Icon name="lock" /> How we tested private access <Icon name="down" />
                  </summary>
                  <p>
                    Chrome encrypted two inputs for our test contract. The buyer signed a read permit and
                    recovered the correct result. With its own permit, the second wallet was denied access to
                    the same result.
                  </p>
                  <div className="proof-links">
                    <a href={explorer + "/tx/" + probeCheck.hash} target="_blank" rel="noreferrer">
                      View comparison on BscScan ↗
                    </a>
                  </div>
                  <p>
                    Try it with your own test wallet. Only the buyer can read this result. The check asks for
                    a one-day read permit for the comparison contract. It costs no gas.
                  </p>
                  {account && !wrong ? (
                    <button type="button" className="outline" disabled={blocks} onClick={checkAccess}>
                      {busy ? "Checking access…" : "Check my access"} <Icon />
                    </button>
                  ) : (
                    walletAction
                  )}
                </details>
              )}
            </section>
          )}
          {lookupForm}
        </>
      ) : (
        <>
          <Heading
            id="CHAIN 97"
            title={pageTitle}
            register={goRegister}
            meta="BNB Smart Chain · Test assets only"
          />
          {create ? (
            payer ? (
              registration
            ) : (
              <div className="live-layout">
                <section className="paper live-empty">
                  <h2>Before you register</h2>
                  <p>
                    Prepare the payable key, four separate participant addresses and the dates for funding and
                    payment. The invoice amount comes later.
                  </p>
                  <div className="between">Registered buyer {buyer && link(buyer)}</div>
                </section>
                {access(true)}
              </div>
            )
          ) : (
            lookupForm
          )}
        </>
      )}
      <footer>
        <button type="button" onClick={reload} disabled={checking}>
          Refresh record
        </button>
        {factory && link(factory)}
        <a href="#/demo">
          Back to guided example <Icon />
        </a>
      </footer>
      {registerInfo && (
        <Modal title="Testnet receivables" kicker="BSC testnet · 97" close={() => showRegisterInfo(false)}>
          <p>
            The register will open once Headroom has a testnet deployment. You can try the full invoice
            process now with sample data.
          </p>
          <a href="#/demo" className="primary">
            Try the guided example <Icon />
          </a>
        </Modal>
      )}
      {review && account && factory && (deal || review.kind === "create") && (
        <ReviewDialog
          live
          review={review}
          next={afterReview[review.kind]}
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
