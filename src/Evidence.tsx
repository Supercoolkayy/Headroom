import run from "../evidence/rehearsal.json";
import probe from "../evidence/browser-probe.json";
import checks from "../evidence/checks.json";
import { explorer } from "./chain";
import { Row } from "./ui";
export default function Evidence() {
  return (
    <section className="evidence">
      <hr />
      <h3>Verification notes</h3>
      <details>
        <summary>BNB testnet simulation</summary>
        <Row
          name="Successful calls"
          value={String(run.rows.filter((row) => row.success).length) + " of " + run.rows.length}
        />
        <Row name="Temporary blocks" value={String(run.simulatedBlocks)} />
        <Row name="Browser encryption · two inputs" value={(probe.ms / 1000).toFixed(3) + " s"} />
        <p>
          The vault processed funding, a short payment, a top-up and a retry. The node discarded all state.
          Returned handles do not reveal whether a payment succeeded.
        </p>
        <a target="_blank" rel="noreferrer" href={explorer + "/block/" + run.baseBlock}>
          Base block {run.baseBlock} ↗
        </a>
        <p className="muted">
          The link identifies the starting state. Simulations have no transaction receipts.
        </p>
      </details>
      <details>
        <summary>Local permission tests</summary>
        <p>{checks.origin}</p>
        {checks.acl.map((line) => (
          <p className="testline" key={line}>
            {line}
          </p>
        ))}
        <Row name="Contract tests passed" value={String(checks.contracts)} />
        <Row name="Model and privacy tests passed" value={String(checks.model)} />
        <Row name="Browser tests passed" value={String(checks.browser)} />
        <p className="muted">
          Repeat with pnpm test, pnpm model and pnpm browser. Signed testnet decryption remains unverified.
        </p>
      </details>
    </section>
  );
}
