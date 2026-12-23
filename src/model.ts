// All cash is in base units. Only the guided example and tests import this module.
export const U = 1_000_000n,
  CAP = 10_000_000n * U,
  MAX = 10000n;
const zeros = () => Array<bigint>(5).fill(0n);
function requireRule(ok: boolean) {
  if (!ok) throw new Error("This action is unavailable for the current terms.");
}
const sum = (a: bigint[]) => a.reduce((n, v) => n + v, 0n);
export class Book {
  face: bigint;
  stage: "proposed" | "open" | "closed" | "cancelled" = "proposed";
  cash = zeros();
  deposited = zeros();
  withdrawn = zeros();
  claim = zeros();
  debit = zeros();
  credited = zeros();
  requests = Array<bigint | undefined>(5).fill(undefined);
  paid = false;
  attempts = 0;
  excess = 0n;
  constructor(lots: bigint) {
    this.face = lots > 0n && lots <= MAX ? lots : 0n;
    this.claim[1] = this.face * 100n * U;
    this.audit();
  }
  open() {
    requireRule(this.stage === "proposed");
    this.stage = "open";
    this.audit();
  }
  cancel() {
    requireRule(
      (this.stage === "proposed" || this.stage === "open") && this.requests.every((v) => v === undefined),
    );
    this.stage = "cancelled";
    this.audit();
  }
  locked(i: number) {
    return this.stage === "open" && this.requests[i] !== undefined;
  }
  deposit(i: number, amount: bigint, moved = amount) {
    requireRule(
      i === 0 ? this.stage === "closed" : i >= 2 && i < 5 && this.stage === "open" && !this.locked(i),
    );
    requireRule(moved >= 0n && moved <= amount);
    const actual = this.deposited[i] + amount <= CAP ? moved : 0n;
    this.cash[i] += actual;
    this.deposited[i] += actual;
    this.audit();
  }
  order(i: number, lots: bigint) {
    requireRule(
      i >= 2 && i < 5 && this.stage === "open" && !this.locked(i) && lots >= 0n && lots <= 4294967295n,
    );
    this.requests[i] = lots;
    this.audit();
  }
  close(expired = false) {
    requireRule(this.stage === "open" && (expired || this.requests.slice(2).every((v) => v !== undefined)));
    for (let i = 2; i <= 4; i++) {
      const q = this.requests[i] ?? 0n,
        price = q * 98n * U,
        face = q * 100n * U;
      if (q > 0n && face <= this.claim[1] && price <= this.cash[i]) {
        this.debit[i] = price;
        this.cash[i] -= price;
        this.cash[1] += price;
        this.claim[i] = face;
        this.claim[1] -= face;
      }
      this.audit();
    }
    this.stage = "closed";
    this.audit();
  }
  settle() {
    requireRule(this.stage === "closed");
    this.attempts++;
    const due = this.face * 100n * U;
    if (!this.paid && due > 0n && this.cash[0] >= due) {
      this.cash[0] -= due;
      this.paid = true;
      for (let i = 1; i < 5; i++) {
        this.credited[i] = this.claim[i];
        this.cash[i] += this.claim[i];
      }
    }
    this.audit();
  }
  withdraw(i: number, moved = this.cash[i]) {
    requireRule(i >= 0 && i < 5 && !this.locked(i) && moved >= 0n && moved <= this.cash[i]);
    this.cash[i] -= moved;
    this.withdrawn[i] += moved;
    this.audit();
  }
  balance() {
    return sum(this.cash) + this.excess;
  }
  audit() {
    const face = this.face * 100n * U;
    requireRule(sum(this.claim) === face && this.claim[1] >= 0n);
    requireRule(sum(this.debit) === this.cash[1] + this.withdrawn[1] - this.credited[1]);
    requireRule(
      sum(this.deposited) - sum(this.withdrawn) === sum(this.cash) && this.cash.every((v) => v >= 0n),
    );
    requireRule(sum(this.credited) === (this.paid ? face : 0n));
    for (let i = 2; i <= 4; i++) {
      requireRule(this.claim[i] === 0n || this.claim[i] === (this.requests[i] ?? 0n) * 100n * U);
      requireRule(
        this.debit[i] * 100n === 98n * this.claim[i] &&
          this.cash[i] + this.withdrawn[i] === this.deposited[i] - this.debit[i] + this.credited[i],
      );
    }
  }
}
export function example(c = 20n) {
  const b = new Book(100n);
  b.open();
  for (const i of [4, 3, 2]) {
    b.deposit(i, 6000n * U);
    b.order(i, [0n, 0n, 60n, 30n, c][i]);
  }
  b.close();
  return b;
}
export function* randomCases(count: number) {
  let seed = 1048;
  const next = (n: number) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return BigInt(Math.floor((seed / 4294967296) * n));
  };
  for (let j = 0; j < count; j++)
    yield {
      face: next(151),
      orders: [0, 1, 2].map(() => (next(8) ? next(71) : undefined)),
      funds: [0, 1, 2].map(() => next(8100) * U),
    };
}
