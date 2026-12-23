import run from "../evidence/rehearsal.json";
import probe from "../evidence/browser-probe.json";
import checks from "../evidence/checks.json";
import { explorer } from "./chain";
import { Icon, Row } from "./ui";
export default function Evidence() {
  const calls = run.rows.filter((row) => row.success).length;
  return (
    <section className="evidence">
      <h3>Verification notes</h3>
      <details name="evidence">
        <summary>
          <span>BNB testnet simulation</span>
          <small>
            {calls} of {run.rows.length} calls
          </small>
          <Icon name="down" />
        </summary>
        <Row name="Successful calls" value={calls + " of " + run.rows.length} />
        <Row name="Temporary blocks" value={String(run.simulatedBlocks)} />
        <Row name="Browser encryption · two inputs" value={(probe.ms / 1000).toFixed(3) + " s"} />
        <p>
          A testnet node simulated funding, a short payment, a top-up and a retry. It discarded every change.
          Only authorized participants can check private results.
        </p>
        <a target="_blank" rel="noreferrer" href={explorer + "/block/" + run.baseBlock}>
          Base block {run.baseBlock} ↗
        </a>
        <p className="muted">
          The link identifies the starting state. Simulations have no transaction receipts.
        </p>
      </details>
      <details name="evidence">
        <summary>
          <span>Local permission tests</span>
          <small>Hardhat · 31337</small>
          <Icon name="down" />
        </summary>
        <p className="muted">{checks.origin}</p>
        {checks.acl.map((line) => (
          <p className="testline" key={line}>
            <Icon name="check" /> {line.replace(/^✔ /, "")}
          </p>
        ))}
        <Row name="Contract tests passed" value={String(checks.contracts)} />
        <Row name="Model and privacy tests passed" value={String(checks.model)} />
        <Row name="Browser tests passed" value={String(checks.browser)} />
        <p className="muted">
          Run pnpm test, pnpm model and pnpm browser to repeat these checks. Signed testnet decryption remains
          unverified.
        </p>
      </details>
      <p className="muted">
        These checks use a simulation and local tests. Live deployment and signed testnet decryption are still
        pending.
      </p>
    </section>
  );
}
