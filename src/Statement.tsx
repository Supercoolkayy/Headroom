import { useState, type ReactNode } from "react";
import {
  Amount,
  Icon,
  Note,
  Paper,
  Row,
  Timeline,
  money,
  parse,
  roles,
  type Activity,
  type Review,
} from "./ui";
export type Figures = {
  face?: bigint;
  advance?: bigint;
  paid?: boolean;
  deposited: bigint;
  cash: bigint;
  withdrawn: bigint;
  requested: bigint;
  quoted: bigint;
  debit: bigint;
  claim: bigint;
  credited: bigint;
  wallet?: bigint;
};
export type Context = {
  suggested?: string;
  depositDefault?: string;
  role: number;
  phase: number;
  submitted: boolean;
  orders: number;
  expired: boolean;
  due: boolean;
  attempts: number;
  fig?: Figures;
  items: Activity[];
  record: () => void;
  review: (r: Review) => void;
  read?: () => void;
  approved?: boolean;
  extra?: ReactNode;
  locked?: boolean;
};
export function Statement(ctx: Context) {
  const {
    role,
    phase,
    submitted,
    orders,
    expired,
    due,
    attempts,
    fig: f,
    items,
    record,
    review,
    read,
    approved,
    extra,
    locked,
  } = ctx;
  const [input, setInput] = useState<string>();
  const [order, setOrder] = useState(ctx.suggested ?? "");
  const seller = role === 1,
    buyer = role === 0,
    desk = role >= 2,
    closed = phase === 3,
    open = phase === 2;
  const pending = submitted && open;
  const shortfall = f?.face === undefined ? undefined : f.paid || f.cash >= f.face ? 0n : f.face - f.cash;
  const live = !!read;
  const disabled = !!locked;
  const button = (text: string, r: Review, secondary = false, blocked = false) => (
    <button
      type="button"
      className={secondary ? "outline" : "primary"}
      disabled={disabled || blocked}
      onClick={() => review(r)}
    >
      {text}
      <Icon />
    </button>
  );
  const withdraw = button("Review withdrawal", { kind: "withdraw", amount: f?.cash });
  const allocation = button("Review repayment", { kind: "settle" });
  const first = phase === 0 && buyer;
  const funding = (desk && open && !expired && !submitted) || (buyer && closed && !f?.paid);
  const planned =
    input ??
    (live ? "" : first ? "" : buyer ? money(shortfall).replaceAll(",", "") : (ctx.depositDefault ?? ""));
  const amount = parse(planned, first);
  const quantity = parse(order, true);
  const box = (label: string, value: string, set: (s: string) => void, lots = false) => (
    <label>
      {label}
      <input
        inputMode="decimal"
        value={value}
        placeholder={lots ? "Multiples of 100" : "cUSDCMock"}
        onChange={(e) => set(e.target.value)}
      />
      {!!value && !parse(value, lots) && (
        <small className="attention">
          {lots ? "Enter whole lots of 100 up to 1,000,000." : "Enter up to 10,000,000 with six decimals."}
        </small>
      )}
    </label>
  );
  const closedNotice =
    expired && open && orders < 3
      ? "The window has ended. Missing requests count as zero."
      : "Process once in the order A, B, C.";
  let action: ReactNode;
  let text: ReactNode;
  let amountTitle = pending ? "Locked until processing" : "Available to withdraw";
  let focal = f?.cash;
  if (live && !f) {
    amountTitle = "Private statement";
    text = "Sign a read permit to see the values this wallet may access.";
    action = (
      <button type="button" disabled={disabled} className="primary" onClick={read}>
        Read my amounts <Icon />
      </button>
    );
  } else if (!f) {
    return null;
  } else if (phase === 4) {
    text = "This payable was cancelled.";
    action = f.cash > 0n && withdraw;
  } else if (first && !expired) {
    amountTitle = "Approve the payable";
    focal = undefined;
    text = "Use whole face lots of 100. Review before sending.";
    action = (
      <>
        {box("Invoice face", planned, setInput, true)}
        {button("Review approval", { kind: "propose", amount }, false, !amount)}
      </>
    );
  } else if (phase === 1 && seller && !expired) {
    amountTitle = "Proposed face";
    focal = f.face;
    text = f.face
      ? "Check the face and dates. Opening funding locks the terms."
      : "Outside supported limits. Cancel this proposal.";
    action = !!f.face && button("Review terms", { kind: "confirm", amount: f.face });
  } else if (phase < 2) {
    amountTitle = expired ? "Deadline passed" : "Awaiting approval";
    focal = undefined;
    text = expired
      ? "The funding window cannot open."
      : phase === 0
        ? "The buyer must approve the invoice."
        : "The supplier must check the approved terms.";
  } else if (open && (orders === 3 || expired)) {
    text = closedNotice;
    action = button("Process batch", { kind: "close" });
  } else if (pending) {
    text = "Your request is in. Your credit stays locked until the batch is processed.";
  } else if (buyer && closed && f.paid) {
    text = "Repayment credited. Any excess remains yours.";
    action = f.cash > 0n ? withdraw : button("Retry allocation", { kind: "settle" });
  } else if (buyer && closed && shortfall === 0n) {
    text = due ? "The vault can now allocate one full repayment." : "You can allocate payment at maturity.";
    action = due && allocation;
  } else if (funding) {
    const needsMoney = buyer || !f.cash;
    amountTitle = buyer ? "Before you continue" : needsMoney ? "Fund your request" : "Available credit";
    if (buyer) focal = undefined;
    text = buyer
      ? "Add the remaining " + money(shortfall) + " first. You can then allocate the repayment in one step."
      : needsMoney
        ? "Only funded requests can be allocated."
        : "You can make one request. Review it before the window closes.";
    const add = (
      <>
        {!buyer && box("Add cUSDCMock", planned, setInput)}
        {live && !approved
          ? button("Review operator access", { kind: "approve" })
          : button(
              buyer && f.cash > 0n ? "Review top-up" : "Review deposit",
              { kind: "deposit", amount },
              false,
              !amount || (f.wallet !== undefined && amount > f.wallet),
            )}
        {f.wallet !== undefined && amount !== undefined && amount > f.wallet && (
          <p className="attention">Insufficient test tokens. Wrap USDCMock before depositing.</p>
        )}
      </>
    );
    action = needsMoney ? (
      add
    ) : (
      <>
        {box("Requested face", order, setOrder, true)}
        <Row name="If filled, pay" value={quantity === undefined ? undefined : (quantity * 98n) / 100n} />
        {button("Review request", { kind: "request", amount: quantity }, false, !quantity)}
        <details>
          <summary>Add funds</summary>
          {add}
        </details>
      </>
    );
  } else if (closed) {
    text = seller
      ? f.paid
        ? "The buyer paid the invoice in full."
        : f.claim === 0n
          ? "The full invoice was financed. No further payment is due to you."
          : f.cash > 0n
            ? "Withdraw your advance now. You’ll receive " + money(f.claim) + " when the buyer pays in full."
            : "Your remaining claim is due when the buyer pays."
      : f.claim === 0n
        ? f.cash > 0n
          ? "Your full deposit is available. No repayment is due to your desk."
          : "No repayment is due to your desk."
        : f.credited > 0n
          ? "Your repayment has been credited."
          : "Unspent funds can be withdrawn before repayment.";
    action = f.cash > 0n && withdraw;
  } else {
    text = "Waiting for requests or the funding cutoff.";
  }
  const amt = f?.face ?? 0n,
    assigned = amt - (f?.claim ?? 0n),
    percent = amt ? Number((assigned * 10000n) / amt) / 100 : 0;
  const sold = seller && closed && f !== undefined;
  const detail =
    sold && f.advance !== undefined ? (
      <Paper title="Financing statement">
        <Row name="Approved invoice" value={amt} />
        <Row name="Face value assigned to funders" value={assigned} />
        {amt > 0n && (
          <>
            <div className="split">
              <div style={{ width: percent + "%" }} />
            </div>
            <div className="legend">
              <span>{percent}% assigned</span>
              <span>{Number((100 - percent).toFixed(2))}% retained</span>
            </div>
          </>
        )}
        <hr />
        <Row name="Assigned face value" value={assigned} />
        <Row name="Financing cost (2%)" value={assigned - f.advance} negative />
        <hr />
        <Row strong name="Net advance" accent value={f.advance} />
        <Row name={f.paid ? "Credited on repayment" : "Due to you on buyer repayment"} value={f.claim} />
        <hr />
        <Row
          strong
          name={f.paid ? "Total proceeds" : "Total proceeds if paid in full"}
          value={f.advance + f.claim}
        />
        {f.withdrawn > 0n && (
          <>
            <Row name="Already withdrawn" value={f.withdrawn} />
            <Row name="Remaining cash" value={f.cash} />
          </>
        )}
      </Paper>
    ) : desk ? (
      <Paper title="Purchase statement">
        {submitted ? (
          <>
            <Row name="Requested face value" value={f?.requested} />
            <Row name="Quoted purchase price" value={f?.quoted} />
            {closed && f && (
              <>
                <div className={f.claim ? "callout good" : "callout"}>
                  <h3>{f.claim ? "Request allocated" : "No allocation"}</h3>
                  {f.claim
                    ? "Your purchase was filled in full."
                    : f.withdrawn > 0n
                      ? "Your purchase used 0.00. Check the withdrawals below."
                      : "Your purchase used 0.00. Your deposit remains available."}
                </div>
                <Row name="Allocated face value" value={f.claim} />
                <Row name="Purchase debit" value={f.debit} />
                <hr />
                <Row
                  strong
                  name={f.credited ? "Credited on repayment" : "Due to you on buyer repayment"}
                  value={f.claim}
                />
              </>
            )}
          </>
        ) : (
          <>
            <Row name="Face per lot" value="100.00" />
            <Row name="Purchase per lot" value="98.00" />
            <p>
              {expired || closed
                ? "No request submitted."
                : "You pay 98 today for a claim of 100 if the buyer pays. Requests fill in full or receive no allocation."}
            </p>
          </>
        )}
        {(!closed || !!f?.withdrawn || live) && (
          <>
            <Row name="Total deposited" value={f?.deposited} />
            <Row name="Withdrawn" value={f?.withdrawn} />
          </>
        )}
        <hr />
        <Note>The supplier’s balance and other desks’ requests are private.</Note>
      </Paper>
    ) : buyer && closed ? (
      <Paper title={f?.paid ? "Invoice paid" : "Amount due"} asset={false}>
        <Amount n={f?.face} />
        <hr />
        <Row name="In the vault" value={f?.cash} />
        <Row
          strong
          name={f?.paid ? "Repayment credited" : "Amount to add"}
          warn={!!shortfall}
          value={f?.paid ? f.face : shortfall}
        />
        {!!shortfall && (
          <p className="muted">Repayment needs the full amount. No repayment credits have been issued.</p>
        )}
        {!!f?.withdrawn && <Row name="Withdrawn" value={f.withdrawn} />}
      </Paper>
    ) : (
      <Paper title="Payable terms">
        <Row name="Approved invoice" value={phase > 0 ? f?.face : "Awaiting buyer"} />
        <Row name="Face per lot" value="100.00" />
        <Row name="Purchase per lot" value="98.00" />
        <Row name="Allocation order" value="A, B, C" />
        <hr />
        <p>
          Each desk can make one funded request. Financing costs 2% of the face sold. Payment depends on the
          buyer.
        </p>
      </Paper>
    );
  const extraActions = (
    <>
      {f && (
        <>
          {(buyer || seller) &&
            phase < 3 &&
            orders === 0 &&
            button("Cancel payable", { kind: "cancel" }, true)}
          {f.cash > 0n &&
            !pending &&
            phase !== 4 &&
            ((buyer && closed) || (desk && open)) &&
            button("Withdraw credit", { kind: "withdraw", amount: f.cash }, true)}
          {buyer &&
            closed &&
            due &&
            ((!!shortfall && f.cash > 0n) || (f.paid && f.cash > 0n)) &&
            button(attempts ? "Retry allocation" : "Submit repayment", { kind: "settle" }, true)}
          {approved && button("Revoke operator", { kind: "revoke" }, true)}
          {f.wallet !== undefined && <Row name="Wallet balance" value={f.wallet} />}
          {live && read && (
            <button className="link" type="button" onClick={read}>
              Hide amounts
            </button>
          )}
        </>
      )}
      {extra}
    </>
  );
  return (
    <>
      <div className={"grid " + (buyer ? "buyer" : "")}>
        <div className="detail">
          {detail}
          <Note>
            {seller
              ? "You see the combined total. Each funder’s purchase stays private."
              : desk
                ? "Only your own request and cash balance are shown."
                : "Only the funders can see their individual purchases."}
          </Note>
        </div>
        <aside className="action">
          <h3>{amountTitle}</h3>
          {focal !== undefined && <Amount n={focal} />}
          <p>{text}</p>
          {buyer && funding && !!f && shortfall !== 0n && box("Add cUSDCMock", planned, setInput)}
          {action && (
            <div className={"actions" + (closed ? " dockable" : "")}>
              {action}
              <small>{live ? "BSC testnet · Test tokens only" : "This example moves no tokens."}</small>
            </div>
          )}
        </aside>
        <section className="paper side">
          {desk ? (
            <>
              <h3>What others see</h3>
              <p>
                The public record shows the request and the batch being processed. Your amounts and allocation
                stay private.
              </p>
              <hr />
              <button type="button" className="link" onClick={record}>
                Compare with public record <Icon />
              </button>
            </>
          ) : (
            <>
              <h3>Invoice activity</h3>
              <Timeline items={items} />
            </>
          )}
        </section>
      </div>
      <div className="tools">{extraActions}</div>
    </>
  );
}
export function badgeFor(role: number, phase: number, fig?: Figures, submitted?: boolean) {
  if (phase === 3 && fig && role >= 2 && submitted) return fig.claim ? "Allocated" : "No allocation";
  if (phase === 3 && fig?.paid) return "Repayment credited";
  return (
    [
      "Awaiting buyer",
      "Review terms",
      "Funding open",
      role === 1 ? "Funding closed" : "Batch processed",
      "Cancelled",
    ][phase] ?? roles[role]
  );
}
