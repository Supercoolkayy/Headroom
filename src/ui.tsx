import { Brand } from "./Brand";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
export const unit = 1000000n;
export const roles = ["Buyer", "Supplier", "Desk A", "Desk B", "Desk C", "Public view"];
export const short = (s: string) => (s.length > 20 ? s.slice(0, 7) + "…" + s.slice(-5) : s);
export function money(n?: bigint) {
  if (n === undefined) return "Private";
  const dec = (n % unit)
    .toString()
    .padStart(6, "0")
    .replace(/0{1,4}$/, "")
    .padEnd(2, "0");
  return (n / unit).toLocaleString("en-US") + "." + dec;
}
export function parse(s: string, lots = false) {
  if (!/^\d{1,10}(\.\d{1,6})?$/.test(s)) return;
  const [w, f = ""] = s.split(".");
  const n = BigInt(w) * unit + BigInt(f.padEnd(6, "0"));
  if (n === 0n || n > 10000000n * unit || (lots && (n % (100n * unit) !== 0n || n > 1000000n * unit))) return;
  return n;
}
export function Icon({ name = "arrow" }: { name?: string }) {
  const paths: Record<string, string> = {
    arrow: "M3 12h17m-7-7 7 7-7 7",
    external: "M5 19 19 5M6 5h13v13",
    down: "m6 9 6 6 6-6",
    menu: "M2 6h20M2 12h20M2 18h20",
    lock: "M6 10V7a6 6 0 0 1 12 0v3M5 10h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-8a2 2 0 0 1 2-2M12 15v2",
    close: "M5 5l14 14M5 19 19 5",
    check: "m5 12 5 5 9-10",
  };
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}
export function Modal({ title, children, close }: { title: string; children: ReactNode; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const trigger = document.activeElement;
    const d = ref.current;
    d?.showModal();
    return () => {
      d?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog ref={ref} onCancel={close} onClose={close} aria-labelledby="modal-title">
      <div className="between">
        <h2 id="modal-title">{title}</h2>
        <button type="button" aria-label="Close" onClick={close}>
          <Icon name="close" />
        </button>
      </div>
      {children}
    </dialog>
  );
}
export function Frame({
  strip,
  profile,
  menu,
  children,
  register,
  record,
  isPublic,
}: {
  strip: ReactNode;
  profile: ReactNode;
  menu: ReactNode;
  children: ReactNode;
  register: () => void;
  record?: () => void;
  isPublic: boolean;
}) {
  const [expanded, set] = useState(false);
  const links = (
    <>
      <button
        type="button"
        className={!isPublic ? "active" : ""}
        onClick={() => {
          set(false);
          register();
        }}
      >
        Receivables
      </button>
      {record && (
        <button
          type="button"
          className={isPublic ? "active" : ""}
          onClick={() => {
            set(false);
            record();
          }}
        >
          Public record
        </button>
      )}
    </>
  );
  return (
    <>
      <div className="strip">
        <div className="wrap between">{strip}</div>
      </div>
      <header>
        <div className="wrap between">
          <Brand />
          <nav>{links}</nav>
          <button
            type="button"
            className="profile"
            aria-label="Account and navigation"
            onClick={() => set(true)}
          >
            <span className="desktop">{profile}</span>
            <span className="mobile">
              <Icon name="menu" />
            </span>
            <span className="desktop">
              <Icon name="down" />
            </span>
          </button>
        </div>
      </header>
      {expanded && (
        <Modal title="Workspace" close={() => set(false)}>
          <div className="stack">
            {profile}
            {links}
            {menu}
          </div>
        </Modal>
      )}
      <main className="wrap desk-view">
        {children}
        <div className="desk-credit">
          <span>© {new Date().getFullYear()} Headroom</span>
          <a href="#/">
            About Headroom <Icon name="external" />
          </a>
        </div>
      </main>
    </>
  );
}
export function Heading({
  id,
  title,
  badge,
  warn,
  meta,
  register,
  record,
  small,
}: {
  id: string;
  title: string;
  badge?: string;
  warn?: boolean;
  meta: ReactNode;
  register?: () => void;
  record?: () => void;
  small?: string;
}) {
  return (
    <div className="intro">
      <div className="crumb">
        {register && (
          <span className="desktop">
            <button type="button" onClick={register}>
              Receivables
            </button>
            <i>/</i>
          </span>
        )}
        <code>{id}</code>
      </div>
      <div className="between title">
        <div>
          <h1>
            {small ? (
              <>
                <span className="desktop">{title}</span>
                <span className="mobile">{small}</span>
              </>
            ) : (
              title
            )}
          </h1>
          {badge && <span className={"badge" + (warn ? " warn" : "")}>{badge}</span>}
        </div>
        {record && (
          <button type="button" className="outline desktop" onClick={record}>
            View public record <Icon name="external" />
          </button>
        )}
      </div>
      <div className="meta">{meta}</div>
    </div>
  );
}
export function Row({
  name,
  value,
  strong,
  accent,
  negative,
  warn,
}: {
  name: string;
  value?: bigint | string;
  strong?: boolean;
  accent?: boolean;
  negative?: boolean;
  warn?: boolean;
}) {
  const val = typeof value === "string" ? value : money(value);
  return (
    <div className={"line" + (strong ? " strong" : "")}>
      <span>{name}</span>
      <span className={accent ? "accent" : warn ? "attention" : ""}>
        {negative && value !== undefined ? "(" + val + ")" : val}
      </span>
    </div>
  );
}
export function Paper({
  title,
  children,
  asset = true,
}: {
  title: string;
  children: ReactNode;
  asset?: boolean;
}) {
  return (
    <section className="paper">
      <div className="between paper-title">
        <h2>{title}</h2>
        {asset && <small>cUSDCMock</small>}
      </div>
      {children}
    </section>
  );
}
export function Amount({ n }: { n?: bigint }) {
  return (
    <div className="amount">
      <b>{money(n)}</b> <small>cUSDCMock</small>
    </div>
  );
}
export function Note({ children }: { children: ReactNode }) {
  return (
    <div className="note">
      <Icon name="lock" />
      {children}
    </div>
  );
}
export type Activity = { title: string; date: string; waiting?: boolean; url?: string };
export function Timeline({ items }: { items: Activity[] }) {
  return (
    <ol className="timeline">
      {items.map((a, i) => (
        <li key={a.url ?? a.title + i} className={a.waiting ? "waiting" : ""}>
          <span>{!a.waiting && <Icon name="check" />}</span>
          {a.url ? (
            <a target="_blank" rel="noreferrer" href={a.url}>
              {a.title} ↗
            </a>
          ) : (
            a.title
          )}
          <small>{a.date}</small>
        </li>
      ))}
    </ol>
  );
}
export type Entry = {
  id: string;
  other: string;
  due: string;
  stage: string;
  amount?: bigint;
  select: () => void;
};
export function Register({ entries, create }: { entries: Entry[]; create?: () => void }) {
  const [q, search] = useState("");
  const [sort, change] = useState<keyof Omit<Entry, "select">>("id");
  const [asc, flip] = useState(true);
  const cols = {
    id: "Reference",
    other: "Counterparty",
    due: "Payment date",
    stage: "Stage",
    amount: "Amount",
  };
  const filtered = entries
    .filter((e) => (e.id + " " + e.other).toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => {
      const x = sort === "due" ? Date.parse(a.due) : (a[sort] ?? ""),
        y = sort === "due" ? Date.parse(b.due) : (b[sort] ?? "");
      return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1);
    });
  return (
    <>
      <div className="between register">
        <h1>Receivables</h1>
        {create && (
          <button type="button" className="primary" onClick={create}>
            New payable <Icon />
          </button>
        )}
      </div>
      <section className="paper">
        <label>
          Search by reference or counterparty
          <input type="search" value={q} onChange={(e) => search(e.target.value)} />
        </label>
        <div className="cols">
          {(Object.keys(cols) as (keyof typeof cols)[]).map((key) => (
            <button
              type="button"
              key={key}
              onClick={() => {
                change(key);
                flip(sort === key ? !asc : true);
              }}
            >
              {cols[key]} {sort === key ? (asc ? "↑" : "↓") : ""}
            </button>
          ))}
        </div>
        {filtered.map((e) => (
          <button key={e.id} type="button" onClick={e.select} className="entry">
            <code>{short(e.id)}</code>
            <span>{e.other}</span>
            <span>{e.due}</span>
            <span>{e.stage}</span>
            <strong>{money(e.amount)}</strong>
          </button>
        ))}
        {!filtered.length && <p>{q ? "No matching receivables." : "No registered payables yet."}</p>}
      </section>
    </>
  );
}
export type Action =
  | "withdraw"
  | "deposit"
  | "request"
  | "confirm"
  | "propose"
  | "close"
  | "settle"
  | "cancel"
  | "approve"
  | "revoke"
  | "create";
export type Review = { kind: Action; amount?: bigint };
export const verbs = {
  withdraw: "Withdraw to wallet",
  deposit: "Add funds",
  request: "Submit request",
  confirm: "Open funding",
  propose: "Approve face value",
  close: "Process batch",
  settle: "Allocate repayment",
  cancel: "Cancel payable",
  approve: "Authorize vault",
  revoke: "Revoke access",
  create: "Register payable",
};
export const effects = {
  withdraw: "Only the amount the token transfers is deducted. Check your wallet after processing.",
  deposit: "The vault pulls from your wallet. Only funds received become credit.",
  request:
    "You can make one request. Your deposit stays locked until the batch runs. You either buy the full amount or pay nothing.",
  confirm:
    "Confirm the amount and open funding. The vault will check requests in the agreed order of A, B, then C.",
  propose: "The supplier will be able to read the proposed amount. The proposal cannot be edited.",
  close: "Apply requests in the agreed order. Each desk can read its own outcome.",
  settle:
    "Each party receives its share only when the full amount is available. Running this again cannot pay anyone twice.",
  cancel: "The payable closes permanently. Deposits can be recovered.",
  approve:
    "The token allows an operator to move your full balance. This vault restricts pulls to deposits you initiate. Revoke at any time.",
  revoke: "End the vault’s ability to pull your funds.",
  create: "The buyer, supplier, three desks, payment time, fixed price and order are permanent.",
};
export function ReviewDialog({
  review,
  close,
  commit,
  source,
  destination,
  live = false,
  children,
}: {
  review: Review;
  close: () => void;
  commit: () => void;
  source: string;
  destination: string;
  live?: boolean;
  children?: ReactNode;
}) {
  return (
    <Modal title={verbs[review.kind]} close={close}>
      <p>{effects[review.kind]}</p>
      <hr />
      <Row name="Network" value={live ? "BSC testnet · 97" : "Guided example"} />
      <Row name="Asset" value="cUSDCMock" />
      <Row name="From" value={source} />
      <Row name="To" value={destination} />
      {review.amount !== undefined && (
        <Row strong name={review.kind === "request" ? "Requested face" : "Amount"} value={review.amount} />
      )}
      {review.kind === "request" && review.amount !== undefined && (
        <Row name="Purchase if filled" value={(review.amount * 98n) / 100n} />
      )}
      {children}
      <hr />
      <p className="muted">
        {live
          ? "Addresses, time, action, encrypted handles and operator expiry are public."
          : "Sample data only. This example moves no tokens."}
      </p>
      <button type="button" className="primary" onClick={commit}>
        {live ? "Continue" : "Apply in example"} <Icon />
      </button>
    </Modal>
  );
}
