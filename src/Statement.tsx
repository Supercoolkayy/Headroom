import { useState, type ReactNode } from "react";
import { Plane } from "./Brand";
import {
  Amount,
  Icon,
  Note,
  Paper,
  Row,
  Timeline,
  money,
  unit,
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
  handoff?: ReactNode;
  compare?: () => void;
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
  const [draft, edit] = useState<{ value: string; deposited?: bigint }>();
  const setInput = (value: string) => edit({ value, deposited: f?.deposited });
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
  const quantity = parse(order, true);
  const cost = quantity === undefined ? undefined : (quantity * 98n) / 100n;
  const unfunded = !!f && cost !== undefined && cost > f.cash;
  const suggestedDeposit = buyer ? shortfall : unfunded && cost && f.cash ? cost - f.cash : undefined;
  const planned =
    draft && draft.deposited === f?.deposited
      ? draft.value
      : live || first
        ? ""
        : suggestedDeposit !== undefined
          ? money(suggestedDeposit).replaceAll(",", "")
          : f?.cash
            ? ""
            : (ctx.depositDefault ?? "");
  const amount = parse(planned, first);
  const room = 10000000n * unit - (f?.deposited ?? 0n);
  const overCap = !first && amount !== undefined && amount > room;
  const insufficient = !first && f?.wallet !== undefined && amount !== undefined && amount > f.wallet;
  const box = (label: string, value: string, set: (s: string) => void, lots = false) => (
    <label>
      {label}
      <input
        autoComplete="off"
        aria-label={label}
        aria-invalid={!!value && (!parse(value, lots) || (!lots && overCap))}
        inputMode="decimal"
        value={value}
        placeholder={lots ? "Multiples of 100" : "cUSDCMock"}
        onChange={(e) => set(e.target.value)}
      />
      {!!value && !parse(value, lots) && (
        <small className="attention">
          {lots
            ? "Use a multiple of 100 from 100 to 1,000,000."
            : "Enter more than 0 and up to 10,000,000, with at most six decimals."}
        </small>
      )}
    </label>
  );
  const closedNotice =
    expired && open && orders < 3
      ? "The window has ended. Missing requests count as zero."
      : "All three requests are in. Check them in order, from Desk A to Desk C. Each must fit in full.";
  let action: ReactNode;
  let text: ReactNode;
  let amountTitle = pending ? "Locked until processing" : "Available to withdraw";
  let focal = f?.cash;
  if (live && !f) {
    amountTitle = "Private statement";
    text = "Sign a read permit to reveal only this wallet’s amounts. Reading moves no funds.";
    action = (
      <button type="button" disabled={disabled} className="primary" onClick={read}>
        Read my amounts <Icon />
      </button>
    );
  } else if (!f) {
    return null;
  } else if (phase === 4) {
    text =
      f.cash > 0n
        ? "The invoice was cancelled. You can take back your unused funds."
        : "This invoice is closed. No further action is needed.";
    action = f.cash > 0n && withdraw;
  } else if (first && !expired) {
    amountTitle = "Approve the payable";
    focal = undefined;
    text = "Enter the full invoice amount in multiples of 100. You’ll review it before sending.";
    action = (
      <>
        {box("Invoice face", planned, setInput, true)}
        {button("Review approval", { kind: "propose", amount }, false, !amount)}
      </>
    );
  } else if (phase === 1 && seller && !expired) {
    amountTitle = "Check the invoice amount";
    focal = f.face;
    text = f.face
      ? "If the amount and due date match your invoice, open funding to the three desks."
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
    amountTitle = "Process the requests";
    focal = undefined;
    text = closedNotice;
    action = button("Process batch", { kind: "close" });
  } else if (pending) {
    text = "Your request is in. This deposit stays locked until all requests are processed.";
  } else if (buyer && closed && f.paid) {
    amountTitle = f.cash > 0n ? "Available to withdraw" : "Payment complete";
    if (!f.cash) focal = undefined;
    text =
      f.cash > 0n
        ? "The invoice has been paid. Your surplus is available to withdraw."
        : "The vault has divided the payment. There’s nothing left for you to pay.";
    action = f.cash > 0n ? withdraw : undefined;
  } else if (buyer && closed && shortfall === 0n) {
    amountTitle = "Ready for repayment";
    focal = f.face;
    text = due
      ? "Release the full invoice payment. Headroom divides it among the supplier and funders."
      : "You can release payment on the due date.";
    action = due && allocation;
  } else if (funding) {
    const needsMoney = buyer || !f.cash;
    amountTitle = buyer
      ? f.cash > 0n
        ? "Top up your payment"
        : "Fund the repayment"
      : needsMoney
        ? "Add funds to the vault"
        : "Available to spend";
    if (needsMoney) focal = undefined;
    text = buyer
      ? "Add " +
        money(shortfall) +
        (f.cash > 0n ? " more" : "") +
        " to cover the invoice. You’ll review the payment separately."
      : needsMoney
        ? live
          ? "Deposit enough to cover your purchase. Next, choose your invoice share."
          : "Use the suggested deposit or enter your own. Next, choose your invoice share."
        : "Pay 98 per 100 of the invoice. You can make one request, in multiples of 100.";
    const add = (
      <>
        {!buyer && box("Add cUSDCMock", planned, setInput)}
        {overCap && (
          <p className="attention" role="alert">
            {room > 0n
              ? "You can add at most " + money(room) + " more."
              : "You’ve reached the deposit limit for this invoice. Withdrawals do not reset it."}
          </p>
        )}
        {live && !approved ? (
          <>
            <p>Authorize the vault before depositing. You can revoke access at any time.</p>
            {button("Review operator access", { kind: "approve" }, false, overCap || insufficient)}
          </>
        ) : (
          button(
            buyer && f.cash > 0n ? "Review top-up" : "Review deposit",
            { kind: "deposit", amount },
            false,
            !amount || overCap || insufficient,
          )
        )}
        {insufficient && (
          <p className="attention">Insufficient test tokens. Wrap USDCMock before depositing.</p>
        )}
      </>
    );
    action = needsMoney ? (
      add
    ) : (
      <>
        {box("Requested face value", order, setOrder, true)}
        <div aria-live="polite">
          <Row name="You pay if filled" value={cost ?? "—"} />
          {unfunded && cost !== undefined && (
            <p className="attention">
              This costs {money(cost - f.cash)} more than your balance. Add funds below or request a smaller
              share.
            </p>
          )}
        </div>
        {button("Review request", { kind: "request", amount: quantity }, false, !quantity || unfunded)}
        <details key={String(f.deposited)}>
          <summary>Add funds</summary>
          {add}
        </details>
      </>
    );
  } else if (closed) {
    text = seller
      ? f.paid
        ? f.cash > 0n
          ? "The buyer paid in full. Your remaining proceeds are ready to withdraw."
          : "You’ve withdrawn all your proceeds. This invoice is complete."
        : f.claim === 0n
          ? f.cash > 0n
            ? "Funders bought the full invoice. Take your advance now. No further payment is due to you."
            : "You’ve withdrawn your advance. The buyer will pay the funders."
          : f.cash > 0n
            ? "Withdraw your advance now. You’ll get " + money(f.claim) + " more when the buyer pays in full."
            : "The buyer still owes you " +
              money(f.claim) +
              ". You can withdraw it once the full invoice is paid."
      : f.claim === 0n
        ? f.cash > 0n
          ? "Your deposit is available in full. Take it back without waiting for the buyer."
          : "You have no funds left in the vault and no payment due."
        : f.credited > 0n
          ? f.cash > 0n
            ? "Your share of the repayment is ready. Withdraw it with any unspent deposit."
            : "You’ve withdrawn all your funds."
          : f.cash > 0n
            ? "Take back your unspent deposit now. Your invoice share is due when the buyer pays."
            : "Your invoice share is due when the buyer pays in full.";
    action = f.cash > 0n && withdraw;
  } else {
    amountTitle = "Collecting requests";
    focal = undefined;
    text = orders + " of 3 requests submitted. Process them once all are in or the funding window closes.";
  }
  const amt = f?.face ?? 0n,
    assigned = amt - (f?.claim ?? 0n),
    percent = amt ? Number((assigned * 10000n) / amt) / 100 : 0;
  const sold = seller && closed && f !== undefined;
  const detail =
    sold && f.advance !== undefined ? (
      <Paper title="Financing statement">
        <Row name="Approved invoice" value={amt} />
        <Row name="Sold to funders" value={assigned} />
        {amt > 0n && (
          <>
            <div className="split">
              <div style={{ width: percent + "%" }} />
            </div>
            <div className="legend">
              <span>{percent}% sold</span>
              <span>{Number((100 - percent).toFixed(2))}% retained</span>
            </div>
          </>
        )}
        <hr />
        <div className="statement-label">Your proceeds</div>
        <Row name="Financing cost (2% of amount sold)" value={assigned - f.advance} negative />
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
        <details className="formula">
          <summary>
            <Icon name="info" /> How are these amounts calculated?
            <Icon name="down" />
          </summary>
          <p>
            For every 100.00 sold, you get 98.00 up front. The difference is the financing cost. You keep the
            unsold portion until the buyer pays.
          </p>
          <div>
            {money(assigned)} sold − {money(assigned - f.advance)} cost ={" "}
            <strong>{money(f.advance)} up front</strong>
          </div>
          <div>
            {money(f.advance)} up front + {money(f.claim)} retained ={" "}
            <strong>{money(f.advance + f.claim)} if paid in full</strong>
          </div>
        </details>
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
            <Row name="Invoice share per lot" value="100.00" />
            <Row name="Cost per lot" value="98.00" />
            <p>
              {expired || closed
                ? "No request submitted."
                : "You pay 98 today for a claim of 100 if the buyer pays. Requests fill in full or receive no allocation."}
            </p>
          </>
        )}
        <Row name="Total deposited" value={f?.deposited} />
        <Row name="Withdrawn" value={f?.withdrawn} />
      </Paper>
    ) : buyer && closed ? (
      <Paper title={f?.paid ? "Invoice paid" : "Amount due"} asset={false}>
        <Amount n={f?.face} />
        <hr />
        <Row name="Your balance in the vault" value={f?.cash} />
        <Row
          strong
          name={f?.paid ? "Repayment credited" : "Amount to add"}
          warn={!!shortfall}
          value={f?.paid ? f.face : shortfall}
        />
        {!!shortfall && <p className="muted">Your deposit stays yours until you release the full payment.</p>}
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
            ((!!shortfall && f.cash > 0n) || f.paid) &&
            button(attempts || f.paid ? "Retry allocation" : "Submit repayment", { kind: "settle" }, true)}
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
        <aside className="action next-action" aria-label="Your next step">
          <div className="folio">
            <Plane />
            {action || ctx.handoff ? "Your next step" : "Your status"}
          </div>
          <h3>{amountTitle}</h3>
          {focal !== undefined && <Amount n={focal} />}
          <p>{text}</p>
          {buyer && funding && !!f && shortfall !== 0n && box("Add cUSDCMock", planned, setInput)}
          {action && (
            <div className="actions">
              {action}
              <small>{live ? "BSC testnet · Test tokens only" : "This example moves no tokens."}</small>
            </div>
          )}
          {ctx.handoff}
        </aside>
        <section className="paper side">
          {desk ? (
            <>
              <h3>
                <Icon name="eye" />
                What others see
              </h3>
              <p>Others can see when you submit a request. Only you can see its size and outcome.</p>
              <hr />
              <button type="button" className="link" onClick={record}>
                Compare with public record <Icon />
              </button>
            </>
          ) : (
            <>
              <h3>
                <Icon name="clock" />
                Invoice activity
              </h3>
              <Timeline items={items} />
              {ctx.compare && (
                <button type="button" className="link see-desk" onClick={ctx.compare}>
                  See Desk C’s view <Icon />
                </button>
              )}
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
