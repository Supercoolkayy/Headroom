# Headroom

**One invoice. Many funders. Private by design.**

Headroom helps suppliers get paid early by selling portions of a buyer-approved invoice. Two funders can buy different portions without seeing each other’s positions. A third cannot buy more than remains.

The buyer approves the amount and the supplier checks it. Each funder deposits cash and makes one request. Using Zama’s fully homomorphic encryption, the invoice vault checks two things while the amounts stay encrypted. Does the purchase fit within the invoice? Has the funder put up enough cash? The vault processes requests in an agreed order and fills each in full or leaves the cash untouched.

In the guided example, Alder Works has a 10,000 invoice due in January. Two funders buy 9,000 between them at 98 per 100. Alder can withdraw 8,820 in December. A third funder asks for 2,000 and keeps its entire deposit. Try 1,000 on a fresh invoice and the purchase fits exactly.

When the buyer pays the full 10,000, the vault splits that single payment among the funders and Alder. Alder receives the remaining 1,000 for total proceeds of 9,820. Getting paid early cost Alder 180.

Addresses and timing remain visible. The buyer must register each invoice honestly and repay it. Headroom cannot verify an invoice’s authenticity, establish legal ownership or guarantee repayment.

---

**Supporting evidence**

Headroom is a BNB Smart Chain testnet prototype. The guided example uses fictional companies and sample amounts. The [registered vault](https://testnet.bscscan.com/address/0x9B3aa8a3324860F97334844c5278C0426A3f6347) used the sponsor’s cUSDCMock. The [browser check](../evidence/browser-wallet.json) exercised real read permits, decryption and denial from a second account. [Try Headroom](https://headroom-bnb.netlify.app/) · [Watch the pitch](https://headroom-bnb.netlify.app/walkthrough.mp4) · [View the source](https://github.com/Supercoolkayy/Headroom)
