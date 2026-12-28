import { useState, useEffect, useRef } from "react";
import { Brand, Plane } from "./Brand";
import { Icon, Modal } from "./ui";
import { example, U } from "./model";
import Payroll from "./Payroll";
import "./home.css";

const topics = [
  ["how-it-works", "How it works"],
  ["privacy", "Privacy"],
  ["faq", "FAQ"],
] as const;
const questions = [
  [
    "What does the supplier pay?",
    "The example uses a fixed 2% discount on the part of the invoice sold. Selling 9,000 of a 10,000 invoice costs 180. The supplier receives 8,820 up front and keeps a claim on the remaining 1,000. There’s no financing charge on that retained share.",
  ],
  [
    "Can the same invoice be financed twice?",
    "Several funders can buy different portions of the same invoice. Within one Headroom register, the buyer cannot register the same payable key again. Each accepted request reduces the encrypted amount left to sell. The buyer must use a consistent key and avoid financing the same debt elsewhere.",
  ],
  [
    "What if a request is too large?",
    "The vault checks requests in the agreed order. Each funder gets one request, which must fit in full and be backed by its deposit. If either check fails, there’s no purchase debit. The deposit becomes available after processing. Network fees still apply.",
  ],
  [
    "Who would use Headroom first?",
    "A manufacturer with small suppliers and several existing finance providers. When one provider reaches its limit, another can fund a share. A single shared register lets them check the same invoice without giving competitors a list of their purchases.",
  ],
  [
    "What if the buyer pays late or in part?",
    "The buyer can add the difference or withdraw the partial payment. The vault distributes repayment only once the full amount is funded and due. If the buyer never pays, the funders and the supplier may never receive what they’re owed.",
  ],
  [
    "Do I need a wallet or real money?",
    "You can run the entire guided example without a wallet. It uses fictional companies and sample amounts. The separate BNB Smart Chain testnet workspace is for testing with a compatible wallet and test tokens only. Headroom is a prototype. It does not offer real financing.",
  ],
];
const jump = (id: string) => {
  const dest = document.getElementById(id);
  dest?.focus({ preventScroll: true });
  dest?.scrollIntoView({
    behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
  });
};

function Walkthrough({ close }: { close: () => void }) {
  const captions = useRef<HTMLTrackElement>(null);
  const [line, setLine] = useState("");
  useEffect(() => {
    const track = captions.current?.track;
    if (!track) return;
    const sync = () => {
      const cue = track.activeCues?.[0];
      setLine(cue instanceof VTTCue && track.mode !== "showing" ? cue.text : "");
    };
    if (track.mode === "disabled") track.mode = "hidden";
    track.addEventListener("cuechange", sync);
    sync();
    return () => track.removeEventListener("cuechange", sync);
  }, []);
  return (
    <Modal title="Headroom in three minutes" close={close}>
      <video
        aria-label="Captioned demonstration of a fictional invoice, private allocations and repayment"
        controls
        autoPlay
        playsInline
        src="/walkthrough.mp4"
      >
        <track ref={captions} kind="captions" src="/walkthrough.vtt" srcLang="en" label="English" />
      </video>
      <p className="film-caption">{line}</p>
      <div className="film-end">
        <small>Guided example · Testnet checks · Captions included</small>
        <a href="#/demo">
          Try it yourself <Icon />
        </a>
      </div>
    </Modal>
  );
}

function Example() {
  const [lots, change] = useState(20);
  const book = example(BigInt(lots));
  const amount = (n: bigint) => (n / U).toLocaleString("en-US");
  const face = book.face * 100n * U;
  const assigned = face - book.claim[1];
  const fits = book.claim[4] > 0n;
  return (
    <div className="example-sheet">
      <div className="sheet-title">
        <span>Sample invoice</span>
        <code>HR-1048</code>
      </div>
      <div className="sheet-amount">
        {amount(face)}
        <small>cUSDCMock</small>
      </div>
      <div className="assignment" aria-hidden="true">
        <span style={{ width: Number((assigned * 100n) / face) + "%" }} />
      </div>
      <div className="sheet-legend">
        <span>{amount(assigned)} financed</span>
        <span>{amount(book.claim[1])} left</span>
      </div>
      <div className="sheet-toggle">
        <strong id="request-label">Desk C requests</strong>
        <fieldset aria-labelledby="request-label">
          {[10, 20].map((n) => (
            <button key={n} type="button" aria-pressed={n === lots} onClick={() => change(n)}>
              {amount(BigInt(n) * 100n * U)}
            </button>
          ))}
        </fieldset>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <p className="sheet-result">
          {fits
            ? "Exact fit. C pays 980 for the final 1,000."
            : "Too large. C keeps its full deposit after the batch closes."}
        </p>
        <div className="sheet-row">
          <span>Cash to Alder today</span>
          <strong>{amount(book.cash[1])}</strong>
        </div>
        <div className="sheet-row">
          <span>Financing cost</span>
          <strong>{amount(assigned - book.cash[1])}</strong>
        </div>
        <div className="sheet-row">
          <span>Alder’s share on repayment</span>
          <strong>{amount(book.claim[1])}</strong>
        </div>
      </div>
    </div>
  );
}
export default function Home() {
  const [overlay, open] = useState<"watch" | "menu" | null>(null);
  const close = () => open(null);
  const visit = (id: string) => {
    close();
    requestAnimationFrame(() => jump(id));
  };
  useEffect(() => {
    const name = location.hash.slice(1);
    if (topics.some(([key]) => key === name)) document.getElementById(name)?.scrollIntoView();
  }, []);
  const links = (
    <>
      {topics.map(([key, label]) => (
        <button type="button" key={key} onClick={() => visit(key)}>
          {label}
        </button>
      ))}
      <a href="#/privacy-lab">Privacy Lab</a>
      <a href="#/judges">Judge walkthrough</a>
    </>
  );
  return (
    <div className="home">
      <div className="hero" id="top">
        <img className="landscape" fetchPriority="high" alt="" src="/flight.webp" width="1774" height="887" />
        <div className="horizon">
          <header className="mast">
            <Brand />
            <nav aria-label="Main navigation">{links}</nav>
            <div className="mast-end">
              <a className="launch" href="#/demo">
                Open app <Icon name="external" />
              </a>
              <button
                type="button"
                aria-label="Open navigation"
                className="hamburger"
                onClick={() => open("menu")}
              >
                <Icon name="menu" />
              </button>
            </div>
          </header>
          <div className="hero-text">
            <div className="eyebrow">
              <span className="eyeline" />
              Private invoice financing
            </div>
            <h1>
              One invoice.
              <br />
              Many funders.
              <br />
              <em>Private by design.</em>
            </h1>
            <p>
              Get paid early on an approved invoice. Funders can buy a share without seeing each other’s
              amounts. Your customer pays once.
            </p>
            <div className="hero-actions">
              <a className="launch main-launch" href="#/demo">
                Try the demo <Icon />
              </a>
              <button className="watch" type="button" onClick={() => open("watch")}>
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <circle cx="12" cy="12" r="10.2" stroke="currentColor" strokeWidth="1.55" />
                  <path
                    d="M10 7.9 16.2 12 10 16.1Z"
                    fill="currentColor"
                    stroke="currentColor"
                    strokeLinejoin="round"
                  />
                </svg>
                Watch video <span>3:00</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="foundation">
        <div className="horizon">
          <div>
            <Icon name="lock" />
            <span>
              Encrypted with <strong>Zama FHE</strong>
            </span>
          </div>
          <div>
            <svg width="23" height="23" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="m12 0 7 7-2.6 2.6L12 5.2 7.6 9.6 5 7zm0 24-7-7 2.6-2.6 4.4 4.4 4.4-4.4L19 17zm-8.8-15.2L6.4 12l-3.2 3.2L0 12zM12 8.5l3.5 3.5-3.5 3.5L8.5 12zM20.8 8.8 24 12l-3.2 3.2-3.2-3.2z" />
            </svg>
            <span>
              Built on <strong>BNB Smart Chain</strong>
            </span>
          </div>
          <a href="#/testnet">
            Explore testnet <Icon name="external" />
          </a>
        </div>
      </div>
      <main className="horizon">
        <section className="payroll-story home-block">
          <div>
            <div className="eyebrow">
              <span className="eyeline" />
              The cash gap
            </div>
            <h2>
              Payroll is <em>Friday.</em>
            </h2>
            <p className="lead">
              Alder has shipped the parts. Its customer approved a 10,000 invoice, but the money arrives next
              month. This week’s wages come to 8,000.
            </p>
            <p className="lead">
              One funder leaves Alder 2,120 short. A second adds 2,940 today for an extra 60 in financing
              cost. Alder can pay the team and keep buying materials.
            </p>
            <a className="comparison" href="#/judges">
              Follow the invoice <Icon />
            </a>
          </div>
          <Payroll />
        </section>
        <section id="how-it-works" tabIndex={-1} className="explain home-block">
          <div>
            <div className="eyebrow">
              <span className="eyeline" />
              How it works
            </div>
            <h2>
              How much <em>still fits?</em>
            </h2>
            <p className="lead">
              Alder Works needs cash for payroll. Its customer has approved an invoice for 10,000, due next
              month.
            </p>
            <ol className="steps">
              <li>
                <strong>Two funders buy a share.</strong>
                <p>
                  Desk A buys a 6,000 share and Desk B buys 3,000. They pay 98 for every 100 they buy. That
                  gives Alder 8,820 up front.
                </p>
              </li>
              <li>
                <strong>Headroom checks the limit.</strong>
                <p>
                  Only 1,000 remains. Try changing Desk C’s request. Headroom checks whether it fits in full
                  without telling C how much is left.
                </p>
              </li>
              <li>
                <strong>The customer pays once.</strong>
                <p>
                  On the due date, Headroom splits the full payment among the funders and sends Alder any
                  share it kept.
                </p>
              </li>
            </ol>
          </div>
          <Example />
        </section>
        <section id="privacy" tabIndex={-1} className="privacy-story home-block">
          <img src="/envelope.webp" alt="" width="1254" height="1254" loading="lazy" />
          <div>
            <div className="eyebrow">
              <span className="eyeline" />
              Privacy
            </div>
            <h2>
              A shared limit.
              <br />
              <em>Private numbers.</em>
            </h2>
            <p className="lead">
              A public balance would let rivals track purchases. Marking the whole invoice as sold would shut
              out the second funder. Zama’s fully homomorphic encryption lets Headroom check what’s left
              without publishing the amounts.
            </p>
            <dl>
              <div>
                <dt>Suppliers</dt>
                <dd>See the total advance, cost and remaining claim.</dd>
              </div>
              <div>
                <dt>Funders</dt>
                <dd>See only their own request, purchase and credit.</dd>
              </div>
              <div>
                <dt>Buyers</dt>
                <dd>See what they owe and how much they’ve paid.</dd>
              </div>
              <div>
                <dt>The public</dt>
                <dd>Can see addresses, actions and timing. These can still give clues about a deal.</dd>
              </div>
            </dl>
            <a href="#/privacy-lab" className="comparison">
              Verify permissions on BNB Chain <Icon />
            </a>
            <br />
            <a href="#/demo" className="comparison">
              Compare the views <Icon />
            </a>
          </div>
        </section>
        <section id="faq" tabIndex={-1} className="answers home-block">
          <div>
            <div className="eyebrow">
              <span className="eyeline" />
              FAQ
            </div>
            <h2>
              Before you
              <br />
              <em>get started.</em>
            </h2>
          </div>
          <div>
            {questions.map(([title, answer]) => (
              <details name="question" key={title}>
                <summary>{title}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>
      <footer className="signoff">
        <div className="horizon">
          <div className="end-invite">
            <h2>
              See it <em>in action.</em>
            </h2>
            <a href="#/demo" className="launch main-launch">
              Try the demo <Plane />
            </a>
          </div>
          <div className="foot-nav">
            <Brand light />
            {links}
            <a href="#/testnet">
              Testnet <Icon name="external" />
            </a>
          </div>
          <div className="foot-terms">
            <span>© {new Date().getFullYear()} Headroom</span>
            <span>Testnet prototype · Sample invoices and test tokens only</span>
          </div>
        </div>
      </footer>
      {overlay === "menu" && (
        <Modal title="Explore Headroom" close={close}>
          <div className="stack">
            {links}
            <a href="#/testnet">
              Explore testnet <Icon name="external" />
            </a>
          </div>
        </Modal>
      )}
      {overlay === "watch" && <Walkthrough close={close} />}
    </div>
  );
}
