import { useState } from "react";
import { Book, example, U } from "./model";
import { Statement, badgeFor, type Figures } from "./Statement";
import {
  Frame,
  Heading,
  Register,
  ReviewDialog,
  roles,
  Icon,
  Note,
  Timeline,
  Modal,
  parse,
  Row,
  type Review,
} from "./ui";
const names = [
  "Fenwick Supply Co",
  "Alder Works Ltd",
  "Rowan Finance",
  "Elm Capital",
  "Cedar Finance",
  "Public record",
];
const initials = ["FS", "AW", "RF", "EC", "CF", "HR"];
const phaseOf = (b: Book) => ({ proposed: 1, open: 2, closed: 3, cancelled: 4 })[b.stage];
type Sample = { id: string; book: Book };
const start = () => [{ id: "HR-1048", book: example() }];
const due = "07 Jan 2027";
export default function Guided() {
  const [list, setList] = useState<Sample[]>(start);
  const [pos, setPos] = useState(0);
  const [role, setRole] = useState(1);
  const [view, setView] = useState<"register" | "deal" | "public">("deal");
  const [review, ask] = useState<Review>();
  const [create, form] = useState(false);
  const [draft, input] = useState("10000");
  const [notice, say] = useState("");
  const { book: b, id } = list[pos];
  const phase = phaseOf(b);
  const change = (i: number) => {
    ask(undefined);
    say("");
    if (i < 5) setRole(i);
    setView(i === 5 ? "public" : "deal");
    scrollTo(0, 0);
  };
  const record = () => change(5);
  const register = () => {
    setView("register");
    say("");
    scrollTo(0, 0);
  };
  const reset = () => {
    setList(start());
    setPos(0);
    change(1);
  };
  const add = (book: Book, who: number) => {
    setList([...list, { id: "HR-" + (1048 + list.length), book }]);
    setPos(list.length);
    change(who);
  };
  function commit() {
    if (!review) return;
    const { kind, amount = 0n } = review;
    let i = role;
    let message = "";
    switch (kind) {
      case "withdraw":
        b.withdraw(i);
        message = "Example withdrawal applied. Your available cash has been updated.";
        break;
      case "confirm":
        b.open();
        i = 2;
        break;
      case "deposit":
        b.deposit(i, amount);
        message = "Example deposit applied.";
        break;
      case "request":
        b.order(i, amount / (100n * U));
        if (i < 4 && b.requests[i + 1] === undefined) i++;
        else if (b.requests.slice(2).every((x) => x !== undefined)) i = 1;
        break;
      case "cancel":
        b.cancel();
        break;
      case "close":
        b.close(true);
        i = 1;
        break;
      case "settle": {
        const already = b.paid;
        b.settle();
        message = already
          ? "Already credited. This retry changed no balances."
          : b.paid
            ? "Repayment credited. Switch to the supplier or a desk to see the proceeds."
            : "Repayment submitted. No claims credited.";
        break;
      }
    }
    change(i);
    say(message);
  }
  const f: Figures = {
    face: role < 2 ? b.face * 100n * U : undefined,
    advance: role === 1 ? b.cash[1] + b.withdrawn[1] - b.credited[1] : undefined,
    paid: role < 2 ? b.paid : undefined,
    deposited: b.deposited[role],
    cash: b.cash[role],
    withdrawn: b.withdrawn[role],
    requested: (b.requests[role] ?? 0n) * 100n * U,
    quoted: (b.requests[role] ?? 0n) * 98n * U,
    debit: b.debit[role],
    claim: b.claim[role],
    credited: b.credited[role],
  };
  const badge = badgeFor(role, phase, f, b.requests[role] !== undefined);
  const pub = view === "public",
    current = pub ? 5 : role;
  const goLive = (
    <a className="testlink" href="#/testnet">
      Open testnet <Icon />
    </a>
  );
  const actions = (
    <>
      <button type="button" onClick={reset}>
        Reset example
      </button>
      {goLive}
    </>
  );
  const strip = (
    <>
      <span className="guide">
        <span className="desktop">
          <span className="guide-marker" aria-hidden="true" /> Guided example <i />
        </span>
        Sample data
      </span>
      <div className="switch">
        <label>
          <span className="desktop">View as</span>
          <select aria-label="Switch view" value={current} onChange={(e) => change(Number(e.target.value))}>
            {roles.map((name, i) => (
              <option key={name} value={i}>
                {name}
              </option>
            ))}
          </select>
          <Icon name="down" />
        </label>
        <span className="desktop">{actions}</span>
      </div>
    </>
  );
  const history = [
    { title: pub ? "Deal opened" : "Invoice approved", date: "08 Dec 2026" },
    ...(phase === 3
      ? [{ title: pub ? "Batch processed" : "Funding closed", date: "10 Dec 2026" }]
      : phase === 4
        ? [{ title: "Cancelled", date: "08 Dec 2026" }]
        : []),
    ...Array.from({ length: b.attempts }, () => ({ title: "Repayment submitted", date: due })),
    ...(!pub && !b.attempts && phase !== 4
      ? [{ title: "Buyer repayment due", date: due, waiting: true }]
      : []),
  ];
  const profile = (
    <>
      <b className="avatar">{initials[current]}</b>
      <span>
        <strong>{names[current]}</strong>
        <small>{pub ? "Read only" : roles[current] + " view"}</small>
      </span>
    </>
  );
  const footer = (
    <footer>
      <strong>Guided example</strong>
      <button type="button" onClick={() => add(new Book(100n), 1)}>
        Replay from approval
      </button>
      <button type="button" onClick={() => add(example(10n), 4)}>
        Try exact fit
      </button>
      <button
        type="button"
        onClick={() => {
          const next = example();
          next.withdraw(1);
          next.deposit(0, 9900n * U);
          next.settle();
          add(next, 0);
        }}
      >
        Try shortfall
      </button>
      <button type="button" onClick={register}>
        All receivables <Icon />
      </button>
    </footer>
  );
  return (
    <Frame
      strip={strip}
      menu={
        <div
          className="stack"
          onClickCapture={(e) => {
            if (e.target instanceof HTMLButtonElement) e.currentTarget.closest("dialog")?.close();
          }}
        >
          {actions}
        </div>
      }
      register={register}
      record={record}
      isPublic={pub}
      profile={profile}
    >
      {view === "register" ? (
        <Register
          entries={list.map(({ book, id }, i) => ({
            id,
            stage: badgeFor(role, phaseOf(book)),
            select: () => {
              setPos(i);
              change(role);
            },
            due,
            other: names[role === 0 ? 1 : 0],
            amount: role < 2 ? book.face * 100n * U : book.claim[role],
          }))}
          create={() => form(true)}
        />
      ) : pub ? (
        <>
          <Heading
            id={id}
            title="Public record"
            register={register}
            meta={
              <>
                Example activity <i>/</i> No wallet connected
              </>
            }
          />
          <div className="grid public">
            <section className="paper">
              <h2>Visible activity</h2>
              <Timeline items={history} />
              <hr />
              <p className="muted">
                {b.attempts
                  ? "A submitted repayment does not prove that the buyer paid in full."
                  : phase === 3
                    ? "You can see that the vault ran the batch. Only each funder can check its own result."
                    : "The invoice amount is visible only to the buyer and supplier."}
              </p>
            </section>
            <aside className="action">
              <h3>
                <Icon name="lock" /> Encrypted amounts
              </h3>
              <p>
                Public activity can show addresses and timing. Positions and payment amounts are hidden from
                this view.
              </p>
              <div className="actions dockable">
                <button className="primary" type="button" onClick={() => change(role)}>
                  Back to guided example <Icon />
                </button>
                <small>Sample activity only. No live transactions.</small>
              </div>
            </aside>
          </div>
          <Note>This sample has no explorer links. Open testnet to inspect real records.</Note>
        </>
      ) : (
        <>
          <Heading
            id={id}
            register={register}
            title={
              role === 1
                ? "Invoice to " + names[0]
                : role === 0
                  ? phase === 3
                    ? "Review repayment"
                    : "Review payable"
                  : "Your funding request"
            }
            small={role === 1 ? "Payment statement" : undefined}
            badge={badge}
            warn={badge === "No allocation"}
            meta={
              <>
                <span className="desktop">
                  {role === 1 ? "You’re the supplier" : role === 0 ? "You’re the buyer" : roles[role]}
                  <i>/</i>
                  {role === 1 ? "Approved 08 Dec 2026" : role === 0 ? "Supplier · " + names[1] : names[role]}
                  <i>/</i>
                  {role > 1 ? "Payment due" : "Due"} {due}
                </span>
                <span className="mobile">
                  {role === 1 ? "Buyer · " + names[0] : names[role]} <i>/</i> {due}
                </span>
              </>
            }
            record={record}
          />
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
          <Statement
            depositDefault="6000"
            suggested={role === 4 ? "2000" : role === 3 ? "3000" : "6000"}
            key={[pos, role, phase, b.attempts, b.deposited[role]].join("-")}
            role={role}
            phase={phase}
            items={history}
            expired={false}
            due={true}
            orders={b.requests.filter((x) => x !== undefined).length}
            attempts={b.attempts}
            submitted={b.requests[role] !== undefined}
            fig={f}
            record={record}
            review={ask}
            extra={
              <>
                {phase === 2 && b.requests.slice(2).some((v) => v === undefined) && (
                  <button type="button" className="link" onClick={() => ask({ kind: "close" })}>
                    Skip to cutoff and process <Icon />
                  </button>
                )}
                {phase === 3 && role === 1 && !b.paid && (
                  <button className="link" type="button" onClick={() => change(0)}>
                    Review as buyer <Icon />
                  </button>
                )}
              </>
            }
          />
          {review && (
            <ReviewDialog
              review={review}
              close={() => ask(undefined)}
              commit={commit}
              source={review.kind === "withdraw" ? "Invoice vault" : names[role]}
              destination={review.kind === "withdraw" ? names[role] : "Invoice vault"}
            >
              <Row name="Payable" value={id} />
              <Row name="Funding cutoff" value="10 Dec 2026" />
              <Row name="Payment due" value={due} />
            </ReviewDialog>
          )}
        </>
      )}
      {!pub && footer}
      {create && (
        <Modal title="New payable" close={() => form(false)}>
          <p>Approve a new fictional payable in the buyer view.</p>
          <Row name="Buyer" value={names[0]} />
          <Row name="Supplier" value={names[1]} />
          <Row name="Payment due" value={due} />
          <label>
            Approved face · multiples of 100
            <input value={draft} inputMode="numeric" onChange={(e) => input(e.target.value)} />
          </label>
          <button
            className="primary"
            type="button"
            disabled={!parse(draft, true)}
            onClick={() => {
              form(false);
              add(new Book((parse(draft, true) ?? 0n) / (100n * U)), 1);
            }}
          >
            Approve sample payable <Icon />
          </button>
        </Modal>
      )}
    </Frame>
  );
}
