# Verify the public BSC testnet contracts

**Sourcify confirmed exact matches for creation and runtime bytecode at all five addresses** in the [original Headroom demo](https://github.com/Supercoolkayy/Headroom/blob/main/public/deployment.json) on chain 97. The checks completed on 28 December 2026 UTC. BscScan verification remains unconfirmed. Source verification identifies deployed code. Contract safety and private amounts are outside its scope.

| Contract | Sourcify source                                                                        | BscScan activity                                                                                                   |
| -------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Registry | [0xe285…ff98](https://repo.sourcify.dev/97/0xe2857c8e79a89649b3892068aff1198b5197ff98) | [Deployment](https://testnet.bscscan.com/tx/0x89020a1c7e9bdc9013ac469b7c47b8d4ba71ff439efa4c60c48c3b262d4bb765)    |
| Probe    | [0xbe5c…1215](https://repo.sourcify.dev/97/0xbe5c4eb2f3ca8bf8570237827093ca53084c1215) | [Deployment](https://testnet.bscscan.com/tx/0x25cef4e0f89d7d66aed2f24b76429716db89d323b412a0ac94dbacd8fef9368b)    |
| Vault 1  | [0x9B3a…6347](https://repo.sourcify.dev/97/0x9B3aa8a3324860F97334844c5278C0426A3f6347) | [Registry call](https://testnet.bscscan.com/tx/0x9fe0177bf2c7240e6b816f1b014a8e5ef781e56a09f9ebf622147df48ee0bf05) |
| Vault 2  | [0x518D…4525](https://repo.sourcify.dev/97/0x518D74B742a9850C60dE7a0335422a91E1834525) | [Registry call](https://testnet.bscscan.com/tx/0x50f5fef641c13408046c84931eb69890559d6d840785538b77808261504d2fc5) |
| Vault 3  | [0x5f02…41c1](https://repo.sourcify.dev/97/0x5f0284f03daAa5204C400A9c55Ab2BadEE7241c1) | [Registry call](https://testnet.bscscan.com/tx/0xd67bc22812429f2b04e7486a85c2dbdcb2637ce52170674dcb08c3e4ccad6197) |

## Reproduce the runtime check

Use the repository's pinned Node and pnpm versions. These commands read public testnet data and do not sign transactions or send source to an explorer.

```sh
pnpm install --frozen-lockfile
pnpm compile
node scripts/verify-release.mjs --out=cache/verification
```

The script checks the complete Solidity Standard JSON inputs against the release hashes, recompiles them with `0.8.30+commit.73712a01` and compares each deployed byte with `eth_getCode`. This includes metadata and all immutable values. It checks the two direct deployments against their transaction data. For the vaults it decodes each successful `Registry.create` call, checks the factory address and creation nonce, and reconstructs the constructor input from the public arguments.

## Check explorer records

Open the Sourcify links above or use its [v2 API](https://docs.sourcify.dev/docs/api/) at `https://sourcify.dev/server/v2/contract/97/<address>`. Look for `exact_match` in both `creationMatch` and `runtimeMatch`. An accepted verification job alone is insufficient.

For an authorized release, `node scripts/verify-release.mjs --sourcify` runs the checks again and sends missing source submissions to Sourcify. It sends only the pinned compiler input, compiler version, contract identifier and creation transaction hash. No wallet or API key is required.

## Optional BscScan submission

BscScan maintains a separate verification record. Its [Etherscan V2 API](https://docs.etherscan.io/api-reference/endpoint/verifysourcecode) requires an API key. To submit manually, open the [testnet verification form](https://testnet.bscscan.com/verifyContract) and choose Solidity Standard JSON Input. Use the entry for each address in `cache/verification/contracts.json`.

| Contract   | Input file               | Contract identifier                       |
| ---------- | ------------------------ | ----------------------------------------- |
| Registry   | `Registry.standard.json` | `project/contracts/Registry.sol:Registry` |
| Probe      | `Probe.standard.json`    | `project/contracts/Probe.sol:Probe`       |
| Each vault | `Registry.standard.json` | `project/contracts/Vault.sol:Vault`       |

Choose compiler `v0.8.30+commit.73712a01` and the MIT license for the Headroom contracts. Keep the original remappings, Cancun target, IR compilation and optimizer settings of 200 runs. Paste the matching `constructorArguments` hex string without a `0x` prefix. Leave it empty for Probe. Each vault has distinct dates and needs its own arguments. Confirm each result on the address's Code tab.
