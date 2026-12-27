import { Brand, Plane } from "./Brand";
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
    sheet: "M14 2H5v20h14V7Zm0 0v5h5M9 12h6M9 16h4",
    cycle: "M3 5v6h6M3 11a9 9 0 1 1 2 7",
    clock: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 7v5l3 2",
    book: "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5Q17 3 12 6Zm0 0v14",
    search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Zm-2 5 6 6",
    swap: "M3 8h17l-4-4M21 16H4l4 4",
    eye: "M2 12Q12-4 22 12 12 28 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
    plus: "M4 12h16M12 4v16",
    info: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM12 16v-4h-1M12 8.2v.2",
    wallet: "M20 8V6H5a2 2 0 0 1 0-4h13M3 4v14a2 2 0 0 0 2 2h15v-4M21 11h-5a2 2 0 1 0 0 4h5z",
    globe: "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3q-8 9 0 18 8-9 0-18",
    branch: "M12 3v4m-8 7v-3h16v3M12 7v7M2 17h4v4H2zM10 17h4v4h-4zM18 17h4v4h-4z",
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
export function Modal({
  title,
  children,
  close,
  kicker,
}: {
  title: string;
  children: ReactNode;
  close: () => void;
  kicker?: string;
}) {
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
      {kicker && <div className="folio">{kicker}</div>}
      <div className="between dialog-title">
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
  help,
  inRegister,
}: {
  strip: ReactNode;
  profile: ReactNode;
  menu: ReactNode;
  children: ReactNode;
  register: () => void;
  record?: () => void;
  isPublic: boolean;
  help?: () => void;
  inRegister?: boolean;
}) {
  const [expanded, set] = useState(false);
  const links = (
    <>
      <button
        type="button"
        className={!isPublic ? "active" : ""}
        aria-current={inRegister ? "page" : undefined}
        onClick={() => {
          set(false);
          register();
        }}
      >
        <Icon name="sheet" /> Receivables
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
          <Icon name="globe" /> Public record
        </button>
      )}
    </>
  );
  return (
    <div className="work-app">
      <button type="button" className="skip-work" onClick={() => document.getElementById("content")?.focus()}>
        Skip to workspace
      </button>
      <div className="strip">
        <div className="wrap between">{strip}</div>
      </div>
      <header>
        <div className="wrap between">
          <Brand />
          <nav aria-label="Workspace">{links}</nav>
          {help && (
            <button type="button" className="guide-button" onClick={help}>
              <Icon name="book" />
              <span>Guide</span>
            </button>
          )}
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
        <Modal title="Workspace" kicker="Headroom" close={() => set(false)}>
          <div className="stack">
            <div className="menu-owner">{profile}</div>
            {links}
            {menu}
          </div>
        </Modal>
      )}
      <main id="content" tabIndex={-1} className="wrap desk-view">
        {children}
        <div className="desk-credit">
          <span>© {new Date().getFullYear()} Headroom</span>
          <a href="#/">
            About Headroom <Icon name="external" />
          </a>
        </div>
      </main>
    </div>
  );
}
function EditorialTitle({ text }: { text: string }) {
  const splitAt = text.startsWith("Invoice to ") ? 10 : text.lastIndexOf(" ");
  return splitAt < 1 ? (
    text
  ) : (
    <>
      {text.slice(0, splitAt)} <em>{text.slice(splitAt + 1)}</em>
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
      <div className="hills" aria-hidden="true" />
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
        {badge && <span className={"badge" + (warn ? " warn" : "")}>{badge}</span>}
      </div>
      <div className="between title">
        <div>
          <h1>
            {small ? (
              <>
                <span className="desktop">
                  <EditorialTitle text={title} />
                </span>
                <span className="mobile">
                  <EditorialTitle text={small} />
                </span>
              </>
            ) : (
              <EditorialTitle text={title} />
            )}
          </h1>
        </div>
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
        <h2>
          <Icon name="sheet" />
          {title}
        </h2>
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
export function Register({
  entries,
  create,
  amountLabel = "Amount",
  sample = false,
}: {
  entries: Entry[];
  create?: () => void;
  amountLabel?: string;
  sample?: boolean;
}) {
  const [q, search] = useState("");
  const [sort, change] = useState<keyof Omit<Entry, "select">>("id");
  const [asc, flip] = useState(true);
  const cols = {
    id: "Reference",
    other: "Counterparty",
    due: "Payment date",
    stage: "Stage",
    amount: amountLabel,
  };
  const filtered = entries
    .filter((e) => (e.id + " " + e.other).toLowerCase().includes(q.toLowerCase().trim()))
    .sort((a, b) => {
      const x = sort === "due" ? Date.parse(a.due) : (a[sort] ?? ""),
        y = sort === "due" ? Date.parse(b.due) : (b[sort] ?? "");
      return (x < y ? -1 : x > y ? 1 : 0) * (asc ? 1 : -1);
    });
  return (
    <>
      <Heading
        id={sample ? "Sample register" : "Testnet register"}
        title="Your receivables"
        meta={
          sample
            ? "Open an invoice to see what’s next."
            : "Select an invoice to review activity. Only the registered buyer can create a payable."
        }
      />
      <section className="paper register-paper">
        <div className="between register">
          <label className="lookup">
            <Icon name="search" />
            <input
              type="search"
              placeholder="Reference or counterparty"
              aria-label="Search by reference or counterparty"
              value={q}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          {create && (
            <button type="button" className="primary" onClick={create}>
              <Icon name="plus" />
              New payable
            </button>
          )}
        </div>
        <div className="result-count" role="status">
          {filtered.length} {filtered.length === 1 ? "invoice" : "invoices"} · cUSDCMock
        </div>
        <label className="small-sort">
          Sort by
          <select
            value={sort + (asc ? "+" : "-")}
            onChange={(e) => {
              change(e.target.value.slice(0, -1) as keyof typeof cols);
              flip(e.target.value.endsWith("+"));
            }}
          >
            {Object.entries(cols).flatMap(([key, name]) =>
              ["+", "-"].map((dir) => (
                <option key={key + dir} value={key + dir}>
                  {name} {dir === "+" ? "↑" : "↓"}
                </option>
              )),
            )}
          </select>
        </label>
        <div className="cols">
          {(Object.keys(cols) as (keyof typeof cols)[]).map((key) => (
            <button
              type="button"
              key={key}
              aria-label={"Sort by " + cols[key] + (sort === key && asc ? " descending" : " ascending")}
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
            <span>
              <small>Due </small>
              {e.due}
            </span>
            <span>{e.stage}</span>
            <strong>
              <small>{amountLabel}</small>
              {money(e.amount)}
              <Icon />
            </strong>
          </button>
        ))}
        {!filtered.length && (
          <div className="empty-book">
            <Plane />
            <p>{q ? "No matching receivables." : "No registered payables yet."}</p>
            {q ? (
              <button className="link" type="button" onClick={() => search("")}>
                Clear search <Icon name="close" />
              </button>
            ) : (
              <small>
                {create
                  ? "Choose New payable to register your first invoice."
                  : "Open an existing record with its vault address below."}
              </small>
            )}
          </div>
        )}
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
  propose: "Approve invoice amount",
  close: "Process batch",
  settle: "Allocate repayment",
  cancel: "Cancel payable",
  approve: "Authorize vault",
  revoke: "Revoke access",
  create: "Register payable",
};
export const effects = {
  withdraw:
    "Move all available cash to your wallet. Any amount the token cannot transfer stays available here.",
  deposit:
    "Move funds from your wallet into this invoice’s vault. Only the amount received becomes available.",
  request:
    "This is your only request. Your deposit stays locked until processing. You either buy the full amount or pay nothing.",
  confirm:
    "Confirm the amount and open funding. The vault will check requests in the agreed order of A, B, then C.",
  propose: "The supplier will be able to read the proposed amount. The proposal cannot be edited.",
  close:
    "Check requests in order, from Desk A to Desk C. Each desk can see only its own outcome. Any missing request counts as zero.",
  settle:
    "Each party receives its share only when the full amount is available. Running this again cannot pay anyone twice.",
  cancel: "This permanently closes the invoice. Each funder can still withdraw its unused deposit.",
  approve:
    "The token allows an operator to move your full balance. This vault restricts pulls to deposits you initiate. Revoke at any time.",
  revoke: "End the vault’s ability to pull your funds.",
  create:
    "Check the five addresses and dates. The parties, timing, price and order become permanent when you register.",
};
export function ReviewDialog({
  review,
  close,
  commit,
  source,
  destination,
  live = false,
  children,
  next,
}: {
  review: Review;
  close: () => void;
  commit: () => void;
  source: string;
  destination: string;
  live?: boolean;
  children?: ReactNode;
  next?: string;
}) {
  return (
    <Modal
      kicker={live ? "Review · Testnet" : "Review · Sample data"}
      title={verbs[review.kind]}
      close={close}
    >
      <p>
        {!live && review.kind === "withdraw"
          ? "Move all available cash to your example wallet. This leaves any future payment unchanged."
          : effects[review.kind]}
      </p>
      <div className="receipt">
        {review.amount !== undefined && (
          <Row
            strong
            name={
              review.kind === "request"
                ? "Requested share"
                : review.kind === "confirm"
                  ? "Invoice amount"
                  : "Amount"
            }
            value={review.amount}
          />
        )}
        {review.kind === "request" && review.amount !== undefined && (
          <Row name="Cost if filled" value={(review.amount * 98n) / 100n} />
        )}
        <Row name="Network" value={live ? "BSC testnet · 97" : "Guided example"} />
        <Row name="Asset" value="cUSDCMock" />
        <Row name="From" value={source} />
        <Row name="To" value={destination} />
        {children}
      </div>
      {next && (
        <div className="following">
          <Plane />
          <span>{next}</span>
        </div>
      )}
      <p className="review-privacy">
        {live
          ? "Addresses, time, action, encrypted handles and operator expiry are public."
          : "Sample data only. This example moves no tokens."}
      </p>
      <div className="confirm-row">
        <button type="button" className="outline" onClick={close}>
          Go back
        </button>
        <button type="button" className="primary" onClick={commit}>
          {live ? "Continue" : "Apply in example"} <Icon />
        </button>
      </div>
    </Modal>
  );
}
