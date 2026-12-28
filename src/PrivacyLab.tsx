import { useEffect, useRef, useState } from "react";
import { Brand } from "./Brand";
import { Icon, short } from "./ui";
import { explorer } from "./chain";
import readEvidence from "../evidence/browser-wallet.json";
import {
  acl,
  caseNames,
  CheckError,
  highlights,
  matches,
  policy,
  records,
  roleNames,
  totalChecks,
  verifyPermissions,
  type Progress,
  type PublicReport,
  type VaultReport,
} from "./permissions";
import "./privacy-lab.css";

const github = "https://github.com/Supercoolkayy/Headroom/blob/main/";
const band = [
  "The third order would exceed the remaining invoice.",
  "The third order fits the remaining invoice exactly.",
  "The buyer tops up a short payment before anyone receives credit.",
];
const focusRoles = ["Buyer", "Supplier", "A", "B", "C", "Vault"];

function RecordedAccess({ observed }: { observed?: string }) {
  const proof = readEvidence.advanceCheck;
  if (!proof || readEvidence.vault !== records.vaults[0]) return null;
  return (
    <section className="pl-wrap signed-test" id="signed-reads">
      <div className="folio">Recorded browser test · Invoice 01 · {readEvidence.utc.slice(0, 10)} UTC</div>
      <h2>
        One advance. <em>Two signed reads.</em>
      </h2>
      <p>
        Two test wallets asked to read the same encrypted advance. The supplier could open it. The protocol
        denied Desk C. We covered the amount in this capture.
      </p>
      <details>
        <summary>Compare both signed reads</summary>
        <div className="signed-pair">
          <figure>
            <figcaption>Supplier · Authorized</figcaption>
            <img
              loading="lazy"
              src="/supplier-read.png"
              alt="The supplier’s signed read succeeded. The value is masked in this capture."
            />
          </figure>
          <figure>
            <figcaption>Desk C · Denied</figcaption>
            <img
              loading="lazy"
              src="/desk-read.png"
              alt="Desk C’s own read permit was denied for the same advance."
            />
          </figure>
        </div>
        <p>Encrypted reference shared by both checks</p>
        <code>{proof.handle}</code>
        {observed && (
          <p role="status">
            {observed === proof.handle
              ? "The live check returned this same reference."
              : "The live reference differs from this recording. Check the vault before relying on this comparison."}
          </p>
        )}
        <a href={github + "evidence/browser-wallet.json"} target="_blank" rel="noreferrer">
          Inspect the test record <Icon name="external" />
        </a>
      </details>
    </section>
  );
}
const utc = (seconds: bigint) =>
  new Date(Number(seconds) * 1000).toISOString().replace("T", " ").slice(0, 19) + " UTC";
function Mark({ allow, unexpected = false }: { allow: boolean; unexpected?: boolean }) {
  return (
    <span className={"pl-mark" + (allow ? " pl-yes" : "") + (unexpected ? " pl-wrong" : "")}>
      <Icon name={allow ? "check" : "lock"} />
      <span className="pl-sr">
        {allow ? "Granted" : "No grant"}
        {unexpected ? ", differs from policy" : ""}
      </span>
    </span>
  );
}
function Permissions({ result }: { result?: VaultReport }) {
  const [expand, setExpand] = useState(false);
  const [current, setCurrent] = useState(0);
  const field = policy[current];
  const verified = result?.rows[current];
  const rows = expand ? policy : highlights;
  return (
    <>
      <div className="pl-tabletop">
        <p>{result ? "On-chain permissions" : "Expected permissions"}</p>
        <div className="pl-key">
          <span>
            <Mark allow />
            Granted
          </span>
          <span>
            <Mark allow={false} />
            No grant
          </span>
        </div>
      </div>
      <table className="pl-table">
        <caption className="pl-sr">
          {result ? "Verified" : "Expected"} permissions by participant and encrypted field. Select a field to
          inspect it.
        </caption>
        <thead>
          <tr>
            <th scope="col">Encrypted field</th>
            {roleNames.map((name, i) => (
              <th key={name} scope="col" aria-label={name}>
                <span className="pl-full">{name}</span>
                <span className="pl-compact">{focusRoles[i]}</span>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((f) => {
            const i = policy.indexOf(f);
            const states = result?.rows[i].actual ?? f.expected;
            return (
              <tr key={f.name} className={current === i ? "pl-selected" : undefined}>
                <th scope="row">
                  <button
                    type="button"
                    onClick={() => setCurrent(i)}
                    aria-pressed={current === i}
                    aria-controls="pl-inspect"
                  >
                    {f.name}
                  </button>
                </th>
                {states.map((allow, r) => (
                  <td key={roleNames[r]}>
                    <Mark allow={allow} unexpected={allow !== f.expected[r]} />
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
      <button
        type="button"
        className="pl-more"
        aria-expanded={expand}
        onClick={() => {
          setExpand(!expand);
          if (expand && !highlights.includes(field)) setCurrent(0);
        }}
      >
        {expand ? "Show key fields" : "Show all 35 fields"} <Icon name="down" />
      </button>
      <div id="pl-inspect" aria-live="polite">
        <h3>
          <Icon name="search" />
          {field.name}
        </h3>
        <p>
          {verified ? "Granted at this block" : "Expected access"} ·{" "}
          {(verified?.actual ?? field.expected).flatMap((v, i) => (v ? [roleNames[i]] : [])).join(", ") ||
            "None"}
        </p>
        {verified ? (
          <>
            <span>Encrypted reference</span>
            <code>{verified.handle}</code>
          </>
        ) : (
          <span>Select a field to inspect its access. Run the check to see its encrypted reference.</span>
        )}
      </div>
    </>
  );
}
function Sources({ report, which }: { report?: PublicReport; which: number }) {
  const result = report?.vaults[which];
  return (
    <details className="pl-sources">
      <summary>How the check works</summary>
      <p>
        Headroom reads 35 encrypted references per invoice from three published vaults. For each one it asks
        Zama’s access contract about five participants and the vault itself, all at one BNB testnet block.
      </p>
      <p>
        The vault needs permission to compute. A grant lets a participant request a read with their own signed
        permit. These checks cover the six listed addresses. They cannot prove a payout or rule out other
        readers.
      </p>
      <p>
        Addresses, timing and activity stay public. A participant can sometimes infer limits from their own
        order, the fixed price or public token wrapping.
      </p>
      {report && result && (
        <>
          <p>Block hash · {report.provider}</p>
          <code>{report.hash}</code>
          <p>Addresses checked for this invoice</p>
          {result.actors.map((a, r) => (
            <a key={a} href={explorer + "/address/" + a} target="_blank" rel="noreferrer">
              {roleNames[r]} <code>{short(a)}</code> <Icon name="external" />
            </a>
          ))}
        </>
      )}
      <div className="pl-source-links">
        <a href={explorer + "/address/" + acl} target="_blank" rel="noreferrer">
          Access contract <Icon name="external" />
        </a>
        <a href={github + "evidence/reconciliation.json"} target="_blank" rel="noreferrer">
          Recorded checks <Icon name="external" />
        </a>
        <a href={github + "contracts/Vault.sol"} target="_blank" rel="noreferrer">
          Vault source <Icon name="external" />
        </a>
        <a href={"https://repo.sourcify.dev/97/" + records.vaults[which]} target="_blank" rel="noreferrer">
          Verify on Sourcify <Icon name="external" />
        </a>
      </div>
    </details>
  );
}

export default function PrivacyLab() {
  const [which, setWhich] = useState(() => Math.max(0, ["0", "1", "2"].indexOf(location.hash.split("/")[2])));
  const [progress, setProgress] = useState<Progress>();
  const [report, setReport] = useState<PublicReport>();
  const [error, setError] = useState("");
  const current = useRef<AbortController | undefined>(undefined);
  useEffect(
    () => () => {
      current.current?.abort();
      current.current = undefined;
    },
    [],
  );
  const run = async () => {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setError("");
    setReport(undefined);
    setProgress({ checked: 0, retry: false });
    const timeout = window.setTimeout(() => controller.abort(), 90000);
    try {
      const r = await verifyPermissions(controller.signal, (event) => {
        if (current.current === controller) setProgress(event);
      });
      if (current.current !== controller) return;
      controller.signal.throwIfAborted();
      setReport(r);
      if (r.matched !== totalChecks) {
        const first = r.vaults.findIndex((v) => matches(v.rows) !== v.rows.length * roleNames.length);
        if (first >= 0) setWhich(first);
      }
    } catch (e) {
      if (current.current === controller)
        setError(
          e instanceof CheckError
            ? e.message
            : "The testnet did not return a complete result. Check your connection and try again.",
        );
    } finally {
      clearTimeout(timeout);
      if (current.current === controller) {
        current.current = undefined;
        setProgress(undefined);
      }
    }
  };
  const result = report?.vaults[which];
  const count = report?.matched;
  const mismatch = !!report && count !== totalChecks;
  const advance = result?.rows[0];
  const desc = report
    ? mismatch
      ? "Some grants differ from the expected policy. See the differences below."
      : "All 105 encrypted references matched the expected access for the six addresses per vault."
    : "Check three real testnet invoices against Zama’s public permission list.";
  const cancel = () => {
    current.current?.abort();
    current.current = undefined;
    setProgress(undefined);
    setError("Check stopped. No results were saved.");
  };
  return (
    <div className="pl">
      <header>
        <div className="pl-wrap pl-head">
          <Brand />
          <nav aria-label="Headroom">
            <a href="#/judges">Judge tour</a>
            <a href="#/testnet">
              Testnet <Icon />
            </a>
          </nav>
        </div>
      </header>
      <main>
        <section className="pl-hero">
          <div className="pl-wrap">
            <div className="folio">
              <Icon name="lock" /> Privacy Lab <span>·</span> BNB testnet
            </div>
            <h1>
              Who can read <em>what?</em>
            </h1>
            <p>
              The supplier sees the total advance. Each funder sees its own share. Check those rules directly
              on the blockchain without revealing a single amount.
            </p>
          </div>
        </section>
        <div id="lab-results" className="pl-wrap">
          <aside aria-label="Verification">
            <section className="pl-run">
              <div className="folio">
                <span /> BNB Smart Chain · 97
              </div>
              <div role="status" aria-live="polite" aria-atomic="true">
                <h2>
                  {report
                    ? count + " of " + totalChecks + " permissions matched"
                    : progress
                      ? progress.checked + " of " + totalChecks + " checked"
                      : error
                        ? "Check incomplete"
                        : "630 permission checks"}
                </h2>
                <p>
                  {progress
                    ? progress.retry
                      ? "Restarting with a second testnet provider…"
                      : progress.checked === totalChecks
                        ? "Confirming the block hash…"
                        : "Reading the access list at one block…"
                    : error || desc}
                </p>
              </div>
              {progress && (
                <progress value={progress.checked} max={totalChecks} aria-label="Permissions checked" />
              )}
              {report && (
                <div className="pl-block">
                  <a href={explorer + "/block/" + report.block} target="_blank" rel="noreferrer">
                    Block {String(report.block)} <Icon name="external" />
                  </a>
                  <span>{utc(report.timestamp)}</span>
                </div>
              )}
              <button type="button" className="pl-submit" onClick={progress ? cancel : run}>
                {progress ? "Stop check" : report ? "Verify again" : "Verify privacy on BNB Chain"}
                <Icon name={progress ? "close" : report ? "cycle" : "arrow"} />
              </button>
              <small>No wallet, signature or gas required.</small>
            </section>
            {mismatch && (
              <div className="pl-issues" role="alert">
                <strong>Grants that differ</strong>
                {report?.vaults.map((v, i) => {
                  const diffs = v.rows.flatMap((f) =>
                    f.actual.flatMap((state, j) =>
                      state !== f.expected[j]
                        ? [f.name + " · " + roleNames[j] + (state ? " gained access" : " lacks access")]
                        : [],
                    ),
                  );
                  return diffs.length ? (
                    <details key={v.address}>
                      <summary>
                        {caseNames[i]} ({diffs.length})
                      </summary>
                      {diffs.map((x) => (
                        <p key={x}>{x}</p>
                      ))}
                    </details>
                  ) : null;
                })}
              </div>
            )}
            <section className="pl-challenge">
              <div className="folio">Try a signed read</div>
              <h2>
                Same invoice. <em>Different access.</em>
              </h2>
              <p>
                Test your wallet against the supplier’s advance on the first invoice. An unassigned wallet
                should be denied.
              </p>
              <a href="#/testnet/compare">
                Check my wallet’s access <Icon />
              </a>
              <button
                type="button"
                className="pl-jump"
                onClick={() => {
                  const item = document.querySelector<HTMLDetailsElement>("#signed-reads details");
                  if (!item) return;
                  item.open = true;
                  item.querySelector("summary")?.focus({ preventScroll: true });
                  document.getElementById("signed-reads")?.scrollIntoView({ block: "start" });
                }}
              >
                See both recorded reads <Icon name="down" />
              </button>
            </section>
          </aside>
          <section className="pl-matrix">
            <fieldset className="pl-options" aria-label="Invoice">
              {caseNames.map((name, i) => (
                <button type="button" key={name} aria-pressed={which === i} onClick={() => setWhich(i)}>
                  {name}
                </button>
              ))}
            </fieldset>
            <div className="pl-vault">
              <div>
                <div className="folio">
                  Invoice 0{which + 1} · {short(records.vaults[which])}
                </div>
                <p>{band[which]}</p>
              </div>
              <a href={"#/testnet/public/" + records.vaults[which]}>
                Public record <Icon />
              </a>
            </div>
            {result && advance && (
              <div className="pl-finding">
                <strong>{matches(result.rows)} / 210 matched</strong>
                <span>
                  Supplier advance · {advance.actual[1] ? "Supplier granted" : "Supplier has no grant"} ·{" "}
                  {advance.actual[4] ? "Desk C granted" : "No grant for Desk C"}
                </span>
              </div>
            )}
            <Permissions key={which} result={result} />
            <Sources report={report} which={which} />
          </section>
        </div>
        <RecordedAccess observed={report?.vaults[0]?.rows[0]?.handle} />
      </main>
      <footer className="pl-wrap">
        <a href="#/judges">Judge tour</a>
        <a href="#/demo">Guided example</a>
        <a href="#/testnet">
          Testnet workspace <Icon />
        </a>
      </footer>
    </div>
  );
}
