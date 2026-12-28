import { useLayoutEffect, useState } from "react";
import { Scenarios, StepGuide, Journey } from "./Journey";
import { Book, example, U } from "./model";
import { shortPayment } from "./tour";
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
  money,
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
export default function Guided({ scene }: { scene?: string }) {
  const [list, setList] = useState<Sample[]>(() =>
    scene === "fit"
      ? [{ id: "HR-1049", book: example(10n) }]
      : scene === "short"
        ? [{ id: "HR-1050", book: shortPayment() }]
        : start(),
  );
  const [pos, setPos] = useState(0);
  const [role, setRole] = useState(scene === "fit" || scene === "desk" ? 4 : scene === "short" ? 0 : 1);
  const [view, setView] = useState<"register" | "deal" | "public">("deal");
  const [review, ask] = useState<Review>();
  const [create, form] = useState(false);
  const [draft, input] = useState("10000");
  const [guide, explain] = useState<number>();
  const [resetting, confirmReset] = useState(false);
  const [notice, say] = useState("");
  const [confirmation, advance] = useState(0);
  useLayoutEffect(() => {
    if (!confirmation) return;
    const message = document.getElementById("result");
    const primary = document.querySelector(".next-action .primary, .next-action .role-link");
    if (!message || !primary) return;
    // Keep the handoff and its next action together on short screens.
    const overflow = primary.getBoundingClientRect().bottom + 32 - window.innerHeight;
    if (overflow > 0) scrollBy(0, Math.min(overflow, message.getBoundingClientRect().top - 56));
    message.focus({ preventScroll: true });
  }, [confirmation]);
  const { book: b, id } = list[pos];
  const phase = phaseOf(b);
  const change = (i: number) => {
    ask(undefined);
    explain(undefined);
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
    confirmReset(false);
    setList(start());
    setPos(0);
    change(1);
  };
  const add = (book: Book, who: number) => {
    setList([...list, { id: "HR-" + (Number(list[0].id.slice(3)) + list.length), book }]);
    setPos(list.length);
    change(who);
  };
  const nextDesk = b.requests.findIndex((v, i) => i >= 2 && v === undefined);
  const afterRequest = b.requests.findIndex((v, i) => i >= 2 && i !== role && v === undefined);
  const orders = b.requests.slice(2).filter((x) => x !== undefined).length;
  const replay = () => add(new Book(100n), 1);
  function commit() {
    if (!review) return;
    const { kind, amount = 0n } = review;
    let i = role;
    let message = "";
    switch (kind) {
      case "withdraw":
        b.withdraw(i);
        message = money(amount) + " moved to your sample wallet.";
        break;
      case "confirm":
        b.open();
        i = 2;
        message = "Funding is open. You’re now Desk A, the first funder.";
        break;
      case "deposit":
        b.deposit(i, amount);
        message = money(amount) + " added to your example balance.";
        break;
      case "request":
        b.order(i, amount / (100n * U));
        i = afterRequest < 0 ? 1 : afterRequest;
        message =
          roles[role] +
          " submitted its request. " +
          (i === 1
            ? "You’re now the supplier. All three requests are ready to process."
            : "Continue as " + roles[i] + ", the next funder.");
        break;
      case "cancel":
        b.cancel();
        message = "Invoice cancelled. Funders can recover unused deposits.";
        break;
      case "close":
        b.close(true);
        i = 1;
        message = "Requests processed. You’re viewing the supplier’s combined result.";
        break;
      case "settle": {
        const already = b.paid;
        b.settle();
        message = already
          ? "Already credited. This retry changed no balances."
          : b.paid
            ? "Repayment credited. Each participant can check their own proceeds."
            : "The payment was short. Your funds are still here. Add the difference to try again.";
        break;
      }
    }
    change(i);
    say(message);
    advance((n) => n + 1);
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
  // The step indicator uses only this role’s own information.
  const step =
    phase === 1 || phase === 4
      ? 0
      : phase === 2
        ? 1
        : f.paid || f.credited > 0n
          ? 4
          : role === 0 || (role === 1 && !f.cash) || b.attempts > 0
            ? 3
            : 2;
  const switchButton = (i: number, label: string) => (
    <button type="button" className="role-link" onClick={() => change(i)}>
      <Icon name="swap" />
      {label}
      <Icon />
    </button>
  );
  const handoff =
    phase === 4
      ? undefined
      : phase === 1 && role !== 1
        ? switchButton(1, "Check terms as supplier")
        : phase === 2 && nextDesk > 1 && (role < 2 || b.requests[role] !== undefined)
          ? switchButton(nextDesk, "Continue as " + roles[nextDesk])
          : phase === 3 && role === 0 && f.paid
            ? switchButton(1, "View supplier proceeds")
            : phase === 3 && role === 1 && !f.paid
              ? switchButton(0, "Review as buyer")
              : phase === 3 && role >= 2
                ? switchButton(1, "View supplier statement")
                : undefined;
  const afterReview =
    review &&
    (
      {
        confirm: "Next, you’ll switch to Desk A to add funds and request a share.",
        request:
          afterRequest < 0
            ? "Next, you’ll switch to the supplier to process all three requests."
            : "Next, you’ll switch to " + roles[afterRequest] + " to make a separate request.",
        close: "Next, you’ll see the combined result as the supplier.",
        deposit:
          role === 0
            ? "The money stays in the vault until you release the full payment."
            : "Next, choose the share of the invoice you want to buy.",
        settle: f.paid
          ? "This invoice has already been paid. A retry leaves all balances unchanged."
          : (f.face ?? 0n) > f.cash
            ? "Your balance is short. This attempt will leave the money in your vault."
            : "Next, switch to the supplier to see the proceeds.",
      } as Partial<Record<Review["kind"], string>>
    )[review.kind];
  const goLive = (
    <a className="testlink" href="#/testnet">
      Open testnet <Icon />
    </a>
  );
  const actions = (
    <>
      <button type="button" onClick={() => confirmReset(true)}>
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
          <span className="view-as">View as</span>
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
    { title: pub ? "Invoice registered" : "Invoice approved", date: "08 Dec 2026" },
    ...(phase === 2 || phase === 3 ? [{ title: "Funding opened", date: "08 Dec 2026" }] : []),
    ...(pub && orders ? [{ title: "Requests submitted", date: "Before cutoff" }] : []),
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
  const scenarios = (
    <Scenarios
      register={view === "register" ? undefined : register}
      replay={replay}
      fit={() => add(example(10n), 4)}
      partial={() => add(shortPayment(), 0)}
    />
  );
  return (
    <Frame
      strip={strip}
      inRegister={view === "register"}
      help={pub ? undefined : () => explain(Math.min(step, 3))}
      menu={
        <div
          className="stack"
          onClickCapture={(e) => {
            if (e.target instanceof HTMLButtonElement) e.currentTarget.closest("dialog")?.close();
          }}
        >
          {actions}
          <a href="#/judges">
            Judge walkthrough <Icon />
          </a>
          <a href="#/privacy-lab">
            Privacy Lab <Icon />
          </a>
        </div>
      }
      register={register}
      record={record}
      isPublic={pub}
      profile={profile}
    >
      {view === "register" ? (
        <Register
          sample
          amountLabel={role < 2 ? "Invoice amount" : "Your share"}
          entries={list.map(({ book, id }, i) => ({
            id,
            stage:
              role >= 2 && book.stage === "closed" && book.requests[role] !== undefined
                ? book.claim[role]
                  ? "Allocated"
                  : "No allocation"
                : role < 2 && book.paid
                  ? "Repayment credited"
                  : badgeFor(role, phaseOf(book)),
            select: () => {
              setPos(i);
              change(role);
            },
            due,
            other: names[role === 0 ? 1 : 0],
            amount: role < 2 ? book.face * 100n * U : book.stage === "closed" ? book.claim[role] : undefined,
          }))}
          create={() => {
            input("10000");
            form(true);
          }}
        />
      ) : pub ? (
        <>
          <Heading
            id={id}
            title="Public record"
            register={register}
            meta={
              <>
                Read only <i>/</i> What anyone can see
              </>
            }
          />
          <div className="grid public">
            <section className="paper">
              <h2>
                <Icon name="clock" />
                Visible activity
              </h2>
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
            <aside className="action privacy-aside">
              <div className="folio">
                <Icon name="lock" /> Privacy
              </div>
              <h3>Encrypted amounts</h3>
              <p>
                An observer can see addresses and timing. The invoice amount, individual purchases and cash
                balances stay hidden.
              </p>
              <div className="actions">
                <button className="primary" type="button" onClick={() => change(role)}>
                  Back to guided example <Icon />
                </button>
                <small>Sample activity only. No live transactions.</small>
              </div>
            </aside>
          </div>
          <Note>This example has no explorer links. Only confirmed testnet transactions have receipts.</Note>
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
                    ? f.paid
                      ? "Payment complete"
                      : "Review repayment"
                    : "Review payable"
                  : "Your funding request"
            }
            small={role === 1 ? "Payment statement" : undefined}
            badge={badge}
            warn={badge === "No allocation"}
            meta={
              <>
                <span className="desktop">
                  {role === 1
                    ? "You’re the supplier"
                    : role === 0
                      ? "You’re the buyer"
                      : "You’re funding as " + roles[role]}
                  <i>/</i>
                  {role === 1 ? names[1] : role === 0 ? "Supplier · " + names[1] : names[role]}
                  <i>/</i>
                  {role > 1 ? "Payment due" : "Due"} {due}
                </span>
                <span className="mobile">
                  {role === 1 ? names[0] : names[role]} <i>/</i> Due {due}
                </span>
              </>
            }
            record={record}
          />
          {phase !== 4 && <Journey current={step} show={explain} replay={replay} />}
          {notice && (
            <p className="notice" role="status" tabIndex={-1} id="result">
              <Icon name="check" />
              <span>{notice}</span>
              <button type="button" aria-label="Dismiss notice" onClick={() => say("")}>
                <Icon name="close" />
              </button>
            </p>
          )}
          <Statement
            depositDefault="6000"
            suggested={role === 4 ? "2000" : role === 3 ? "3000" : "6000"}
            key={[pos, role, phase, b.attempts, role === 0 ? b.cash[0] : undefined].join("-")}
            role={role}
            phase={phase}
            items={history}
            expired={false}
            due={true}
            orders={orders}
            handoff={handoff}
            compare={role === 1 && phase === 3 ? () => change(4) : undefined}
            attempts={b.attempts}
            submitted={b.requests[role] !== undefined}
            fig={f}
            record={record}
            review={ask}
            extra={
              phase === 2 &&
              nextDesk > 1 && (
                <button type="button" className="link" onClick={() => ask({ kind: "close" })}>
                  Skip to cutoff and process <Icon />
                </button>
              )
            }
          />
          {review && (
            <ReviewDialog
              review={review}
              next={afterReview}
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
      {!pub && scenarios}
      {guide !== undefined && !pub && (
        <StepGuide
          index={guide}
          show={explain}
          close={() => explain(undefined)}
          replay={replay}
          visit={change}
          desk={nextDesk > 1 ? nextDesk : undefined}
          phase={phase}
          stepNow={step}
        />
      )}
      {resetting && (
        <Modal title="Reset this example?" kicker="Guided example" close={() => confirmReset(false)}>
          <p>
            Start again with the original supplier statement. This removes any sample invoices you added and
            clears your example actions.
          </p>
          <div className="confirm-row">
            <button type="button" className="outline" onClick={() => confirmReset(false)}>
              Keep working
            </button>
            <button type="button" className="primary" onClick={reset}>
              Reset now <Icon name="cycle" />
            </button>
          </div>
        </Modal>
      )}
      {create && (
        <Modal title="New payable" kicker="Buyer · Sample data" close={() => form(false)}>
          <p>
            Enter the amount Fenwick owes. You’ll switch to Alder Works to check the terms before funding
            opens.
          </p>
          <Row name="Buyer" value={names[0]} />
          <Row name="Supplier" value={names[1]} />
          <Row name="Payment due" value={due} />
          <label>
            Invoice amount · cUSDCMock
            <input value={draft} inputMode="numeric" onChange={(e) => input(e.target.value)} />
            <small className={parse(draft, true) ? "" : "attention"}>
              Enter a multiple of 100, up to 1,000,000.
            </small>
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
