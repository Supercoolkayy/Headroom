import { Book, example, U } from "./model.ts";

export const payroll = 8000n * U;
export const whole = (n: bigint) => (n / U).toLocaleString("en-US");

// Compare the same approved invoice with and without the second desk.
// An absent order expires at the cutoff, just as in the reference model.
export function advanceWith(second: boolean) {
  const book = new Book(100n);
  book.open();
  for (const desk of second ? [2, 3] : [2]) {
    book.deposit(desk, 6000n * U);
    book.order(desk, desk === 2 ? 60n : 30n);
  }
  book.close(true);
  const advance = book.cash[1];
  return {
    advance,
    fee: book.face * 100n * U - book.claim[1] - advance,
    retained: book.claim[1],
    gap: advance - payroll,
  };
}

export function shortPayment() {
  const next = example();
  next.withdraw(1);
  next.deposit(0, 9900n * U);
  next.settle();
  return next;
}

export function paymentAt(step: number) {
  const book = shortPayment();
  if (step > 0) book.deposit(0, 100n * U);
  if (step > 1) book.settle();
  if (step > 2) book.settle();
  return book;
}
