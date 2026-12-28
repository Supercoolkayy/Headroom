import { useState } from "react";
import { advanceWith, whole, payroll } from "./tour";
import "./payroll.css";

export default function Payroll() {
  const [second, setSecond] = useState(true);
  const first = advanceWith(false);
  const both = advanceWith(true);
  const { advance, gap, fee } = second ? both : first;
  return (
    <fieldset className="payroll" aria-label="Sample payroll comparison">
      <div className="payroll-label">
        <span>Alder Works</span>
        <span>Sample · cUSDCMock</span>
      </div>
      <div className="payroll-toggle">
        <button type="button" aria-pressed={!second} onClick={() => setSecond(false)}>
          Desk A only
        </button>
        <button type="button" aria-pressed={second} onClick={() => setSecond(true)}>
          Desks A + B
        </button>
      </div>
      <div aria-live="polite" aria-atomic="true">
        <div className="payroll-line">
          Payroll due Friday<strong>{whole(payroll)}</strong>
        </div>
        <div className="payroll-line">
          Cash available today<strong>{whole(advance)}</strong>
        </div>
        <div className="payroll-rail" aria-hidden="true">
          <span style={{ width: Number((advance * 10000n) / both.advance) / 100 + "%" }} />
          <i style={{ left: Number((payroll * 10000n) / both.advance) / 100 + "%" }} />
        </div>
        <div className="payroll-line">
          Financing cost<strong>{whole(fee)}</strong>
        </div>
        <div className="payroll-result" data-covered={second}>
          <span>{gap < 0 ? "Short of payroll" : "Left after payroll"}</span>
          <strong>{whole(gap < 0 ? -gap : gap)}</strong>
        </div>
      </div>
    </fieldset>
  );
}
