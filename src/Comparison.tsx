import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  type Address,
  type Hex,
  type PublicClient,
  type WalletClient,
  encodeFunctionData,
  formatEther,
  zeroHash,
} from "viem";
import { bscTestnet } from "viem/chains";
import probe from "../evidence/probe-live.json";
import { explorer, same } from "./chain";
import { Probe } from "./generated/Probe";
import { Registry } from "./generated/Registry";
import { Vault } from "./generated/Vault";
import { Icon, Modal, Row, money, short } from "./ui";

const contract = probe.address as Address;
const simple = (s: string) => /^(0|[1-9]\d{0,5})$/.test(s);
type Owner = [wallet: WalletClient, who: Address, current: () => boolean];
type Estimate = {
  owner: Address;
  data: Hex;
  estimate: bigint;
  gas: bigint;
  price: bigint;
  expires: number;
};
type Checked = { denied: true; handle: Hex } | { denied: false; handle: Hex; value: bigint };
type Options = {
  client: PublicClient;
  invoice: Address;
  registry: Address;
  buyer: Address;
  account?: Address;
  walletAction: ReactNode;
  connect: () => void;
  connecting: boolean;
  wrong: boolean;
  locked: boolean;
  run: (action: (...owner: Owner) => Promise<void>) => Promise<void>;
  sameWallet: (...owner: Owner) => Promise<boolean>;
  say: (message: string) => void;
  fail: (message: string) => void;
  remember: (hash: Hex) => void;
  receipt?: Hex;
};

export default function Comparison({
  client: p,
  invoice,
  registry,
  buyer,
  account,
  walletAction,
  connect,
  connecting,
  wrong,
  locked,
  run,
  sameWallet,
  say,
  fail,
  remember,
  receipt,
}: Options) {
  const [inputs, setInputs] = useState(["", ""]);
  const [checked, setChecked] = useState<Checked>();
  const [result, setResult] = useState<Checked>();
  const output = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (checked || result) output.current?.scrollIntoView({ block: "nearest" });
  }, [checked, result]);
  const [offer, review] = useState<Estimate>();
  const allowed = !!account && !same(account, buyer);
  useEffect(() => {
    if (!offer) return;
    const timer = setTimeout(
      () => {
        review(undefined);
        fail("The fee estimate expired. Encrypt the numbers again to review a fresh estimate.");
      },
      Math.max(0, offer.expires - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [offer, fail]);
  function clear() {
    setInputs(["", ""]);
    setChecked(undefined);
    setResult(undefined);
    review(undefined);
    say("");
    fail("");
  }
  function prepare() {
    if (locked || !allowed || !inputs.every(simple)) return;
    setResult(undefined);
    setChecked(undefined);
    run(async (w, who, current) => {
      say("Checking test gas and the comparison contract…");
      const [balance, code] = await Promise.all([
        p.getBalance({ address: who }),
        p.getCode({ address: contract }),
      ]);
      if (!current()) return;
      if (!balance) throw Error("gas");
      if (!code || code === "0x") throw Error("Invalid network");
      say("Encrypting on this device. Keep this tab open while the two inputs are prepared.");
      const { browserSession } = await import("./webCrypto");
      if (!current()) return;
      const s = browserSession(w);
      let data: Hex;
      try {
        const { encryptedValues, inputProof } = await s.sdk.encrypt({
          contractAddress: contract,
          userAddress: who,
          values: inputs.map((value) => ({ type: "euint64" as const, value: BigInt(value) })),
        });
        data = encodeFunctionData({
          abi: Probe,
          functionName: "compare",
          args: [encryptedValues[0], encryptedValues[1], inputProof, inputProof],
        });
      } finally {
        s.sdk.dispose();
      }
      if (!current()) return;
      say("Estimating the BSC testnet fee…");
      const [estimate, price] = await Promise.all([
        p.estimateGas({ account: who, to: contract, data }),
        p.getGasPrice(),
      ]);
      if (!(await sameWallet(w, who, current))) return;
      const gas = (estimate * 12n) / 10n;
      if (balance < gas * price) throw Error("gas");
      say("");
      review({ owner: who, data, estimate, price, gas, expires: Date.now() + 120000 });
    });
  }
  function send() {
    if (!offer || !allowed || locked) return;
    review(undefined);
    run(async (w, who, current) => {
      if (!same(offer.owner, who) || Date.now() >= offer.expires) {
        say("");
        fail("Please review a new estimate for this test wallet.");
        return;
      }
      say("Confirm in wallet. Check the contract and test gas fee.");
      const hash = await w.sendTransaction({
        chain: bscTestnet,
        account: who,
        to: contract,
        data: offer.data,
        gas: offer.gas,
        gasPrice: offer.price,
        value: 0n,
      });
      if (current()) {
        clear();
        say("Waiting for network confirmation. You can read your minimum after two confirmations.");
      }
      remember(hash);
    });
  }
  function check(kind: "advance" | "minimum") {
    const advance = kind === "advance";
    const target = advance ? invoice : contract;
    setChecked(undefined);
    setResult(undefined);
    run(async (w, who, current) => {
      say("Looking up the encrypted result on BSC testnet…");
      if (advance) {
        const registered = await p.readContract({
          address: registry,
          abi: Registry,
          functionName: "vaults",
          args: [0n],
        });
        if (!current()) return;
        if (!same(registered, invoice)) throw Error("Unrecognized payable");
      }
      const [h, owner] = advance
        ? await Promise.all([
            p.readContract({ address: invoice, abi: Vault, functionName: "advance" }),
            p
              .readContract({ address: invoice, abi: Vault, functionName: "parties" })
              .then((parties) => parties[1]),
          ])
        : ([
            await p.readContract({ address: contract, abi: Probe, functionName: "minimum", args: [who] }),
            who,
          ] as const);
      if (!current()) return;
      if (h === zeroHash) {
        say(
          advance
            ? "No processed advance is available for this invoice."
            : "There’s no comparison for this address yet. Enter two test numbers to create one.",
        );
        return;
      }
      const { browserSession } = await import("./webCrypto");
      if (!(await sameWallet(w, who, current))) return;
      const s = browserSession(w);
      try {
        say(
          advance
            ? "Sign one read permit for the invoice vault. This costs no gas."
            : "Sign one read permit for the comparison contract. This costs no gas.",
        );
        await s.sdk.permits.grantPermit([target]);
        if (!current()) return;
        say("Reading your result. Checking the permit against the encrypted reference…");
        let outcome: Checked;
        try {
          const [value] = await s.decrypt(target, [h]);
          if (!same(who, owner)) throw Error("Unexpected result");
          outcome = { denied: false, handle: h, value };
        } catch (e) {
          if (same(who, owner) || (e as { code?: string })?.code !== "NOT_ENTITLED") throw e;
          outcome = { denied: true, handle: h };
        }
        if (!(await sameWallet(w, who, current))) return;
        say("");
        if (advance) setChecked(outcome);
        else setResult(outcome);
      } finally {
        s.sdk.dispose();
      }
    });
  }
  function response(item: Checked, advance: boolean) {
    return (
      <div className="trial-outcome" role="status" ref={output}>
        <strong>
          {item.denied
            ? "Access denied as expected"
            : advance
              ? "Supplier access confirmed"
              : "Your decrypted minimum"}
        </strong>
        {item.denied ? (
          <p>The permission check blocked this wallet from reading the supplier’s advance.</p>
        ) : (
          <b>{advance ? money(item.value) + " cUSDCMock" : String(item.value)}</b>
        )}
        <span>Encrypted reference</span>
        <code>{item.handle}</code>
        <button type="button" className="link" onClick={clear}>
          {item.denied ? "Clear result" : "Hide amounts"} <Icon name="close" />
        </button>
      </div>
    );
  }
  return (
    <>
      <div className="trial-grid">
        <section className="paper trial">
          <span className="live-heading">Free · Read permit</span>
          <h2>Check the supplier’s advance</h2>
          <p>
            Try to read the first test invoice’s advance. Only the supplier’s wallet can see the amount. If
            you use another wallet, expect a denial.
          </p>
          <div className="trial-links">
            <a href={"#/testnet/public/" + invoice}>
              Invoice {short(invoice)} <Icon name="external" />
            </a>
            <a href="#/privacy-lab/0">
              Verify permissions without signing <Icon />
            </a>
          </div>
          <small>
            One signature for this vault on chain 97. The permit lasts one day. No gas or payment.
          </small>
          {account ? (
            <button type="button" className="outline" disabled={locked} onClick={() => check("advance")}>
              Check invoice access <Icon name="lock" />
            </button>
          ) : (
            walletAction
          )}
          {checked && response(checked, true)}
        </section>
        <section className="paper trial">
          <span className="live-heading">One transaction · Test gas</span>
          <h2>Find the smaller number</h2>
          <p>
            Encrypt two test numbers in your browser. Headroom’s comparison contract uses Zama to find the
            smaller one on BSC testnet. Only your wallet can read your result.
          </p>
          {account && same(account, buyer) ? (
            <p>
              The reference buyer’s original result is used for the published access check. Switch to a
              different disposable wallet to compare new numbers.
            </p>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                prepare();
              }}
              autoComplete="off"
            >
              <div className="trial-inputs">
                {inputs.map((x, i) => (
                  <label key={i === 0 ? "left" : "right"}>
                    {i === 0 ? "First number" : "Second number"}
                    <input
                      type="text"
                      inputMode="numeric"
                      value={x}
                      placeholder={i === 0 ? "e.g. 42" : "e.g. 17"}
                      autoComplete="off"
                      spellCheck={false}
                      disabled={!account || locked}
                      aria-describedby="input-hint"
                      aria-invalid={!!x && !simple(x)}
                      onChange={(e) => {
                        setInputs(inputs.map((old, j) => (i === j ? e.target.value : old)));
                        setResult(undefined);
                      }}
                    />
                  </label>
                ))}
              </div>
              <small id="input-hint" className={inputs.some((x) => x && !simple(x)) ? "attention" : ""}>
                Whole numbers from 0 to 999,999. Use test data only, without commas or leading zeros.
              </small>
              {account ? (
                <button type="submit" className="primary" disabled={locked || !inputs.every(simple)}>
                  Encrypt and review fee <Icon />
                </button>
              ) : (
                <button type="button" className="outline" disabled={connecting} onClick={connect}>
                  {wrong ? "Switch to testnet" : "Connect to compare"} <Icon />
                </button>
              )}
            </form>
          )}
          {receipt && (
            <a href={explorer + "/tx/" + receipt} rel="noreferrer" target="_blank">
              Confirmed transaction {short(receipt)} <Icon name="external" />
            </a>
          )}
          <a href={explorer + "/address/" + contract} rel="noreferrer" target="_blank">
            Comparison contract {short(contract)} <Icon name="external" />
          </a>
          {account && (
            <>
              <p>
                Already sent a comparison? A free one-day read permit lets you open the latest result for this
                address.
              </p>
              <button type="button" className="outline" disabled={locked} onClick={() => check("minimum")}>
                Read my minimum <Icon name="eye" />
              </button>
            </>
          )}
          {result && response(result, false)}
        </section>
      </div>
      <div className="trial-foot">
        <p>
          Use a disposable wallet. The app clears your values on disconnect or after five minutes. Your
          address, transaction time and encrypted references remain public.
        </p>
        <a href="#/judges">
          Judge walkthrough <Icon />
        </a>
      </div>
      {offer && (
        <Modal
          kicker="Review · BSC testnet"
          title="Compare encrypted numbers"
          close={() => review(undefined)}
        >
          <p>
            The comparison replaces your previous result. Your address and encrypted inputs are public. No
            token transfer or operator approval is involved.
          </p>
          <div className="receipt">
            <Row name="Inputs on this device" value={inputs.join(" and ")} />
            <Row name="Network" value="BSC testnet · 97" />
            <Row name="From" value={offer.owner} />
            <Row name="To" value={contract} />
            <Row name="Transfer" value="0 tBNB" />
            <Row name="Estimated fee" value={formatEther(offer.estimate * offer.price) + " tBNB"} />
            <Row name="Fee at gas limit" value={formatEther(offer.gas * offer.price) + " tBNB"} />
          </div>
          <p className="review-privacy">
            Check the final fee in your wallet. Once confirmed, choose Read my minimum and sign a separate
            read permit.
          </p>
          <div className="confirm-row">
            <button type="button" className="outline" onClick={() => review(undefined)}>
              Go back
            </button>
            <button type="button" className="primary" disabled={locked} onClick={send}>
              Continue to wallet <Icon />
            </button>
          </div>
        </Modal>
      )}
    </>
  );
}
