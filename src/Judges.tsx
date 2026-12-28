import { useState } from "react";
import { Brand } from "./Brand";
import { Icon } from "./ui";
import { example } from "./model";
import Payroll from "./Payroll";
import { paymentAt, whole } from "./tour";
import "./judges.css";

const tour = [
  ["payroll", "Payroll", "Can Alder make", "payroll?"],
  ["limit", "Funding", "What happens to", "the last order?"],
  ["repayment", "Repayment", "What if the buyer", "pays less?"],
  ["proof", "Testnet", "Check the", "evidence."],
] as const;
const examples = [
  {
    title: "The oversized request",
    sample: "desk",
    text: "Desk C asks for more than remains. Compare its untouched deposit with a smaller order.",
    vault: "0x9B3aa8a3324860F97334844c5278C0426A3f6347",
  },
  {
    title: "The exact fit",
    sample: "fit",
    text: "A fresh invoice. Only the final request changes, and this time the whole order fits.",
    vault: "0x518D74B742a9850C60dE7a0335422a91E1834525",
  },
  {
    title: "The short payment",
    sample: "short",
    text: "A buyer tops up a short payment. The contract can credit everyone once, even after a retry.",
    vault: "0x5f0284f03daAa5204C400A9c55Ab2BadEE7241c1",
  },
];

function Order() {
  const [fit, setFit] = useState(false);
  const book = example(fit ? 10n : 20n);
  return (
    <div className="tour-sheet">
      <div className="tour-label">Sample order · Desk C</div>
      <h3>Request a share</h3>
      <div className="tour-choice">
        {[false, true].map((ok) => (
          <button key={String(ok)} type="button" aria-pressed={ok === fit} onClick={() => setFit(ok)}>
            {ok ? "1,000" : "2,000"}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div className="tour-figure">
          <span>{book.claim[4] ? "Request allocated" : "No allocation"}</span>
          <strong>{whole(book.claim[4])}</strong>
        </div>
        <div className="tour-figure">
          Purchase debit <b>{whole(book.debit[4])}</b>
        </div>
        <div className="tour-figure">
          Cash still available <b>{whole(book.cash[4])}</b>
        </div>
      </div>
      <p>Each choice starts a fresh sample. A live order cannot be amended or tried twice.</p>
    </div>
  );
}
function Payment() {
  const [step, setStep] = useState(0);
  const book = paymentAt(step);
  const credit = book.credited.reduce((a, b) => a + b, 0n);
  return (
    <div className="tour-sheet">
      <div className="tour-label">Sample payment · Buyer</div>
      <h3>One payment, one split</h3>
      <div aria-live="polite" aria-atomic="true">
        <div className="tour-figure">
          Buyer’s cash in the vault <b>{whole(book.cash[0])}</b>
        </div>
        <div className="tour-figure">
          Total credited <strong>{whole(credit)}</strong>
        </div>
        <p>
          {
            [
              "The first attempt was 100 short. The buyer still has its full deposit.",
              "Fully funded. Run the split to credit the supplier and funders.",
              "The funders receive 6,000 and 3,000. Alder gets the remaining 1,000.",
              "The second attempt with full funding added zero. No one was paid twice.",
            ][step]
          }
        </p>
      </div>
      <button className="tour-action" type="button" onClick={() => setStep((step + 1) % 4)}>
        {["Add the missing 100", "Split payment", "Retry the split", "Reset payment"][step]}{" "}
        <Icon name={step === 3 ? "cycle" : "arrow"} />
      </button>
    </div>
  );
}
function Checkpoints() {
  return (
    <div className="tour-proof">
      <div className="tour-verdict">
        <div>
          <div className="tour-label">BNB Smart Chain · Testnet 97</div>
          <h2>See who can read the advance.</h2>
          <p>
            Check the supplier and Desk C against the same encrypted value. The Privacy Lab reads public
            permissions directly from BNB Chain. No wallet or gas needed.
          </p>
        </div>
        <div className="tour-actions">
          <a className="tour-action" href="#/privacy-lab">
            Open Privacy Lab <Icon />
          </a>
          <a href="#/testnet/compare">
            Try with a test wallet <Icon name="external" />
          </a>
        </div>
      </div>
      <div className="tour-evidence-heading">
        <h2>Four invoice tests</h2>
        <a
          href="https://github.com/Supercoolkayy/Headroom/blob/main/submission/Evidence.md"
          target="_blank"
          rel="noreferrer"
        >
          Recorded checks <Icon name="external" />
        </a>
      </div>
      <p>
        Examples use synthetic amounts. Live records show actions and timing. Only an authorized private read
        can confirm a credit.
      </p>
      <ol className="tour-cases">
        {examples.map((item, i) => (
          <li key={item.vault}>
            <code>0{i + 1}</code>
            <div>
              <h3>{item.title}</h3>
              <p>{item.text}</p>
            </div>
            <div className="tour-case-links">
              <a href={"#/demo/" + item.sample}>
                Try sample <Icon />
              </a>
              <a href={"#/testnet/public/" + item.vault}>
                Live record <Icon name="external" />
              </a>
            </div>
          </li>
        ))}
        <li>
          <code>04</code>
          <div>
            <h3>Independent supplier</h3>
            <p>
              A separate supplier wallet opened funding and withdrew once after repayment. Two providers
              matched 24 receipts. This run sits outside the three lab examples.
            </p>
          </div>
          <div className="tour-case-links">
            <a href="#/testnet">
              Open register <Icon />
            </a>
          </div>
        </li>
      </ol>
      <div className="tour-notes">
        <p>
          <b>What remains public?</b> Participants, order, approvals and timing. Fixed prices and token
          wrapping can give clues. A buyer must register each invoice honestly and still pay it.
        </p>
        <a
          href="https://github.com/Supercoolkayy/Headroom/blob/main/docs/architecture.md"
          target="_blank"
          rel="noreferrer"
        >
          Read the limits <Icon name="external" />
        </a>
      </div>
    </div>
  );
}
export default function Judges({ scene }: { scene?: string }) {
  const step = Math.max(
    0,
    tour.findIndex(([path]) => scene === path),
  );
  const [, , title, tail] = tour[step];
  const next = tour[step + 1];
  return (
    <div className="judges">
      <header>
        <div className="judge-wrap">
          <Brand />
          <a href="#/privacy-lab">
            Privacy Lab <Icon name="lock" />
          </a>
          <a className="tour-launch" href="#/demo">
            Open app <Icon />
          </a>
        </div>
      </header>
      <main className="judge-wrap">
        <div className="tour-banner">
          <div className="tour-label">
            Judge walkthrough <span> / </span> {step === 3 ? "Evidence index" : "Sample data · No wallet"}
          </div>
          <h1>
            {title} <em>{tail}</em>
          </h1>
        </div>
        <nav className="tour-tabs" aria-label="Walkthrough chapters">
          {tour.map(([path, label], i) => (
            <a key={path} href={"#/judges/" + path} aria-current={i === step ? "step" : undefined}>
              <code>0{i + 1}</code>
              {label}
            </a>
          ))}
        </nav>
        {step === 3 ? (
          <Checkpoints />
        ) : (
          <div className="tour-spread" key={step}>
            <div className="tour-editorial">
              <div className="tour-label">HR-1048 · Fictional invoice</div>
              {step === 0 ? (
                <>
                  <h2>
                    Payroll is Friday.
                    <br />
                    <em>The customer pays next month.</em>
                  </h2>
                  <p>
                    Alder Works has shipped the parts. Its customer approved an invoice for 10,000. Alder
                    needs 8,000 this week to pay the team.
                  </p>
                  <p>
                    Desk A can advance 5,880. Add a second funder and Alder gets <b>2,940 more today</b> for
                    an extra 60 in financing cost.
                  </p>
                </>
              ) : step === 1 ? (
                <>
                  <h2>
                    Three requests.
                    <br />
                    <em>One private limit.</em>
                  </h2>
                  <p>
                    Three desks want 11,000 of a 10,000 invoice. Marking the whole invoice as sold after the
                    first request would block the second. A public running balance could reveal each purchase.
                  </p>
                  <p>
                    Headroom checks each order against the remaining invoice and that desk’s cash, both
                    encrypted. Orders must fit in full, in the agreed order A, B, C.
                  </p>
                  <a href="#/demo/desk">
                    See Desk C’s view <Icon />
                  </a>
                </>
              ) : (
                <>
                  <h2>
                    100 short.
                    <br />
                    <em>Who gets paid?</em>
                  </h2>
                  <p>
                    The buyer owes 10,000. Each funder paid 98 for every 100 it expects back. Alder already
                    withdrew 8,820 and retained a claim for 1,000.
                  </p>
                  <p>
                    Try a short payment, then a full one. A repayment receipt alone can’t tell an observer
                    whether anyone got credited.
                  </p>
                  <a href="#/demo/short">
                    Open the buyer’s statement <Icon />
                  </a>
                </>
              )}
            </div>
            {step === 0 ? <Payroll /> : step === 1 ? <Order /> : <Payment />}
          </div>
        )}
        <div className="tour-continue">
          {step === 0 ? (
            <a href="#/judges/proof">
              Skip to testnet evidence <Icon name="external" />
            </a>
          ) : (
            <a href={"#/judges/" + tour[step - 1][0]}>Back to {tour[step - 1][1].toLowerCase()}</a>
          )}
          {next ? (
            <a className="tour-action" href={"#/judges/" + next[0]}>
              {["Check the orders", "Follow repayment", "See testnet evidence"][step]} <Icon />
            </a>
          ) : (
            <a href="#/judges/payroll">
              Restart walkthrough <Icon name="cycle" />
            </a>
          )}
        </div>
      </main>
    </div>
  );
}
