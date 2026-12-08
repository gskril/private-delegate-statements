import { createConfig, http } from 'wagmi'
import { mainnet } from 'wagmi/chains'
import { baseAccount, injected, safe, walletConnect } from 'wagmi/connectors'

const WALLETCONNECT_ID = process.env.NEXT_PUBLIC_WALLETCONNECT_ID

if (!WALLETCONNECT_ID) {
  throw new Error('Missing NEXT_PUBLIC_WALLETCONNECT_ID')
}

const appName = 'Private Delegate Statements'

const chains = [mainnet] as const

export const wagmiConfig = createConfig({
  chains,
  // EIP-6963 wallets (MetaMask, Rainbow, Coinbase Wallet, etc.) are discovered
  // automatically and added alongside these.
  connectors: [
    injected(),
    walletConnect({ projectId: WALLETCONNECT_ID }),
    baseAccount({ appName }),
    safe(),
  ],
  transports: {
    // Not all RPC providers work well with filtered logs. Alchemy is recommended.
    [mainnet.id]: http(process.env.NEXT_PUBLIC_RPC_URL),
  },
})

declare module 'wagmi' {
  interface Register {
    config: typeof wagmiConfig
  }
}
