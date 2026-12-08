# Contracts

Smart contract that regulates access to anonymity pools of DAO delegates.

## Deployments

| Contract          | Address                                    |
| ----------------- | ------------------------------------------ |
| Semaphore.sol     | 0x4ca12bd748f8567c92ed65ea46b8913d038f99f2 |
| DelegatePools.sol | 0x0000000000572fA1d5fc39988eD0785AF08B0d99 |

## Local Development

From the parent monorepo directory, install dependencies.

```bash
pnpm install
```

Navigate to the contracts directory, compile the contracts and run the tests (Hardhat 3, Node.js test runner).

```bash
cd apps/contracts
pnpm test
```

To deploy or verify, create a `.env` file with `DEPLOYER_KEY` and `ETHERSCAN_API_KEY` (they're only read when a script or task needs them).

```bash
cp .env.example .env
pnpm hardhat run scripts/deploy.ts --network mainnet
```
