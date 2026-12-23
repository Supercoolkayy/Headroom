import { Icon, Modal, roles } from "./ui";

const steps = [
  {
    name: "Approval",
    title: "Agree on the invoice",
    copy: "The buyer confirms what it owes. The supplier checks the amount and due date, then opens the invoice to three funders. Each funder is called a desk.",
    task: "Check the invoice as the supplier. Opening funding fixes the terms.",
    role: 1,
    link: "View supplier",
  },
  {
    name: "Funding",
    title: "Fund a share",
    copy: "Each desk adds money to the invoice vault, then requests a share. For every 100 due later, the desk pays 98 now if its request fits. Headroom checks A, then B, then C. Each request must fit in full.",
    task: "Use each desk’s suggested values or enter your own. A request locks that desk’s funds until processing.",
    role: 2,
    link: "View Desk A",
  },
  {
    name: "Advance",
    title: "Get paid early",
    copy: "The supplier can withdraw the combined proceeds immediately. The 2% financing cost applies only to the share sold. Any unsold portion is due when the buyer pays in full.",
    task: "Review the supplier’s withdrawal. Compare Desk C with the public record to see what stays private.",
    role: 1,
    link: "View supplier",
  },
  {
    name: "Repayment",
    title: "Make one payment",
    copy: "The buyer funds the entire invoice and releases payment. The vault divides it among the funders and the supplier. If the buyer pays too little, the funds stay with the buyer until the difference is added.",
    task: "Review the deposit as the buyer, then review repayment. Return to the supplier to withdraw any remaining cash.",
    role: 0,
    link: "View buyer",
  },
];

export function Journey({
  current,
  show,
  replay,
}: {
  current: number;
  show: (i: number) => void;
  replay: () => void;
}) {
  return (
    <div className="journey">
      <ol aria-label="Invoice steps">
        {steps.map(({ name }, i) => (
          <li key={name} className={current > i ? "past" : current === i ? "present" : ""}>
            <button
              type="button"
              onClick={() => show(i)}
              aria-current={current === i ? "step" : undefined}
              aria-label={name + " guide" + (current > i ? ", complete" : "")}
            >
              <span>{current > i ? <Icon name="check" /> : i + 1}</span>
              {name}
            </button>
          </li>
        ))}
      </ol>
      {current >= 2 ? (
        <button type="button" className="link path-help" onClick={replay}>
          <Icon name="cycle" />
          Start from approval
        </button>
      ) : (
        <button type="button" className="link path-help" onClick={() => show(current)}>
          <Icon name="info" />
          Step details
        </button>
      )}
    </div>
  );
}

export function StepGuide({
  index,
  show,
  close,
  visit,
  replay,
  desk,
  phase,
  stepNow,
}: {
  index: number;
  show: (i: number) => void;
  close: () => void;
  visit: (i: number) => void;
  replay: () => void;
  desk?: number;
  phase: number;
  stepNow: number;
}) {
  const step = steps[index];
  const restart = phase === 4 || (index === 0 && phase !== 1);
  const upcoming = index >= phase && phase < 3;
  const isFunding = phase === 2 && (index === 1 || upcoming);
  const role = isFunding ? (desk ?? 1) : phase === 1 ? 1 : step.role;
  const task =
    phase === 4
      ? "This invoice was cancelled. Start a new example to try the four steps."
      : upcoming
        ? phase === 1
          ? "First, confirm this invoice’s amount and due date as the supplier."
          : desk
            ? "Finish funding first. Continue as " + roles[desk] + " to submit the next request."
            : "All requests are in. Process them as the supplier before continuing."
        : index === 1 && phase === 3
          ? "Funding is closed on this invoice. Check a desk’s result or start again to make your own requests."
          : index === 1 && !desk
            ? "All requests are in. Process them as the supplier to see the combined advance."
            : stepNow === 4 && index >= 2
              ? "This payment has been credited. Check the statement or start a fresh example to repeat these steps."
              : step.task;
  return (
    <Modal title={step.title} kicker={"Demo guide · Step " + (index + 1) + " of 4"} close={close}>
      <div className="mini-route">
        {steps.map(({ name }, i) => (
          <button type="button" key={name} aria-pressed={i === index} onClick={() => show(i)}>
            {name}
          </button>
        ))}
      </div>
      <p>{step.copy}</p>
      <div className="try-this">
        <div className="folio">Try it in the example</div>
        <p>{task}</p>
      </div>
      <p className="review-privacy">
        Use the view menu to change roles. Each role sees its own figures. All money in this example is
        fictional.
      </p>
      {restart ? (
        <button type="button" className="primary" onClick={replay}>
          Start a new example <Icon name="cycle" />
        </button>
      ) : (
        <button type="button" className="primary" onClick={() => visit(role)}>
          {isFunding || upcoming ? "Continue as " + roles[role] : step.link} <Icon />
        </button>
      )}
      {!restart && phase > 1 && (
        <button type="button" className="link guide-replay" onClick={replay}>
          Start again from approval <Icon name="cycle" />
        </button>
      )}
    </Modal>
  );
}

export function Scenarios({
  replay,
  fit,
  partial,
  register,
}: {
  replay: () => void;
  fit: () => void;
  partial: () => void;
  register?: () => void;
}) {
  return (
    <section className="scenarios" aria-label="Other guided examples">
      <div className="between">
        <h2>
          Explore <em>another path</em>
        </h2>
        {register && (
          <button type="button" className="link" onClick={register}>
            All receivables <Icon />
          </button>
        )}
      </div>
      <div className="paths">
        {[
          {
            name: "Replay from approval",
            hint: "Follow a new invoice from the beginning.",
            icon: "cycle",
            select: replay,
          },
          { name: "Try exact fit", hint: "See a smaller request from Desk C.", icon: "sheet", select: fit },
          {
            name: "Try shortfall",
            hint: "Complete a partial buyer payment.",
            icon: "wallet",
            select: partial,
          },
        ].map(({ name, hint, icon, select }) => (
          <button key={name} type="button" aria-label={name} onClick={select}>
            <span className="path-icon">
              <Icon name={icon} />
            </span>
            <span>
              <strong>{name}</strong>
              <small>{hint}</small>
            </span>
            <Icon />
          </button>
        ))}
      </div>
    </section>
  );
}
