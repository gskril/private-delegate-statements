import hardhatNetworkHelpers from '@nomicfoundation/hardhat-network-helpers'
import hardhatNodeTestRunner from '@nomicfoundation/hardhat-node-test-runner'
import hardhatVerify from '@nomicfoundation/hardhat-verify'
import hardhatViem from '@nomicfoundation/hardhat-viem'
import hardhatViemAssertions from '@nomicfoundation/hardhat-viem-assertions'
import 'dotenv/config'
import { configVariable, defineConfig } from 'hardhat/config'

// Config variables are only resolved when a network or task actually needs
// them, so compiling and testing work without a `.env` file.
const DEPLOYER_KEY = configVariable('DEPLOYER_KEY')

export default defineConfig({
  plugins: [
    hardhatViem,
    hardhatViemAssertions,
    hardhatNetworkHelpers,
    hardhatNodeTestRunner,
    hardhatVerify,
  ],
  networks: {
    localhost: {
      type: 'http',
      url: 'http://127.0.0.1:8545',
      accounts: [DEPLOYER_KEY],
    },
    sepolia: {
      type: 'http',
      chainType: 'l1',
      url:
        process.env.SEPOLIA_RPC_URL ??
        'https://ethereum-sepolia-rpc.publicnode.com',
      accounts: [DEPLOYER_KEY],
    },
    mainnet: {
      type: 'http',
      chainType: 'l1',
      url: process.env.MAINNET_RPC_URL ?? 'https://ethereum-rpc.publicnode.com',
      accounts: [DEPLOYER_KEY],
    },
  },
  solidity: {
    compilers: [
      {
        version: '0.8.28',
        settings: {
          optimizer: {
            enabled: true,
            runs: 100000,
          },
        },
      },
    ],
    // Hardhat 3 only emits artifacts for npm contracts that are listed here.
    npmFilesToBuild: [
      '@semaphore-protocol/contracts/Semaphore.sol',
      '@semaphore-protocol/contracts/base/SemaphoreVerifier.sol',
      'poseidon-solidity/PoseidonT3.sol',
    ],
  },
  verify: {
    etherscan: {
      apiKey: configVariable('ETHERSCAN_API_KEY'),
    },
  },
  paths: {
    sources: './src',
  },
})
