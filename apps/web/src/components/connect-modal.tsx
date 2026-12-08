'use client'

import { AlertCircle, Loader2, Wallet } from 'lucide-react'
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from 'react'
import { type Connector, useConnect, useConnectors } from 'wagmi'

import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

type ConnectModalContextValue = {
  openConnectModal: () => void
}

const ConnectModalContext = createContext<ConnectModalContextValue | null>(null)

export function useConnectModal() {
  const context = useContext(ConnectModalContext)
  if (!context) {
    throw new Error('useConnectModal must be used within ConnectModalProvider')
  }
  return context
}

export function ConnectModalProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [open, setOpen] = useState(false)
  const openConnectModal = useCallback(() => setOpen(true), [])
  const value = useMemo(() => ({ openConnectModal }), [openConnectModal])

  return (
    <ConnectModalContext.Provider value={value}>
      {children}
      <ConnectModal open={open} onOpenChange={setOpen} />
    </ConnectModalContext.Provider>
  )
}

const connectorLabels: Record<string, string> = {
  injected: 'Browser Wallet',
  walletConnect: 'WalletConnect',
  baseAccount: 'Base Account',
  safe: 'Safe',
}

function isInIframe() {
  return typeof window !== 'undefined' && window.parent !== window
}

function hasInjectedProvider() {
  return (
    typeof window !== 'undefined' &&
    typeof (window as { ethereum?: unknown }).ethereum !== 'undefined'
  )
}

// EIP-6963 wallets announce themselves with an `rdns`, so the generic injected
// connector is only a fallback for browsers whose wallet doesn't support it.
function useVisibleConnectors() {
  const connectors = useConnectors()

  return useMemo(() => {
    const hasDiscoveredWallet = connectors.some(
      (connector) =>
        connector.type === 'injected' && connector.id !== 'injected'
    )

    return connectors
      .filter((connector) => {
        if (connector.id === 'injected') {
          return !hasDiscoveredWallet && hasInjectedProvider()
        }
        // The Safe connector only works when the app is loaded inside a Safe.
        if (connector.id === 'safe') return isInIframe()
        return true
      })
      .sort(
        // List browser wallets first.
        (a, b) =>
          Number(b.type === 'injected') - Number(a.type === 'injected')
      )
  }, [connectors])
}

function ConnectModal({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const connectors = useVisibleConnectors()
  const connect = useConnect({
    mutation: {
      onSuccess: () => onOpenChange(false),
    },
  })
  const pendingConnector = connect.isPending
    ? connect.variables?.connector
    : undefined
  const pendingConnectorUid =
    pendingConnector && 'uid' in pendingConnector
      ? pendingConnector.uid
      : undefined

  function handleOpenChange(next: boolean) {
    if (!next) connect.reset()
    onOpenChange(next)
  }

  function handleConnect(connector: Connector) {
    // WalletConnect shows its own QR code modal, so get out of its way.
    if (connector.id === 'walletConnect') onOpenChange(false)
    connect.mutate({ connector })
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-[calc(100%-2rem)] rounded-lg sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>Connect a wallet</DialogTitle>
          <DialogDescription>
            Choose how you want to connect your delegate address.
          </DialogDescription>
        </DialogHeader>

        <ul className="flex flex-col gap-2">
          {connectors.map((connector) => {
            const isPending = pendingConnectorUid === connector.uid

            return (
              <li key={connector.uid}>
                <button
                  type="button"
                  onClick={() => handleConnect(connector)}
                  disabled={connect.isPending}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-md border px-3 py-2.5 text-left text-sm font-medium transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed',
                    connect.isPending && !isPending && 'opacity-50'
                  )}
                >
                  <ConnectorIcon connector={connector} />
                  <span className="flex-1">
                    {connectorLabels[connector.id] ?? connector.name}
                  </span>
                  {isPending && (
                    <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
                  )}
                </button>
              </li>
            )
          })}
        </ul>

        {connect.isPending && (
          <p className="text-center text-sm text-muted-foreground">
            Confirm the connection in your wallet
          </p>
        )}

        {connect.error && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <AlertDescription className="break-words">
              {'shortMessage' in connect.error && connect.error.shortMessage
                ? connect.error.shortMessage
                : connect.error.message}
            </AlertDescription>
          </Alert>
        )}
      </DialogContent>
    </Dialog>
  )
}

function ConnectorIcon({ connector }: { connector: Connector }) {
  const icon = connector.icon ?? connectorIcons[connector.id]

  if (icon) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={icon}
        alt=""
        width={28}
        height={28}
        className="h-7 w-7 rounded-md"
      />
    )
  }

  return (
    <span className="flex h-7 w-7 items-center justify-center rounded-md bg-muted">
      <Wallet className="h-4 w-4 text-muted-foreground" />
    </span>
  )
}

// Fallback icons for connectors that don't provide one.
const connectorIcons: Record<string, string> = {
  walletConnect:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 28'%3E%3Crect width='28' height='28' rx='6' fill='%233B99FC'/%3E%3Cpath fill='%23fff' d='M8.4 10.6c3.1-3 8.1-3 11.2 0l.4.4c.2.2.2.4 0 .6l-1.3 1.2c-.1.1-.2.1-.3 0l-.5-.5c-2.2-2.1-5.6-2.1-7.8 0l-.5.5c-.1.1-.2.1-.3 0L8 11.6c-.2-.2-.2-.4 0-.6l.4-.4Zm13.8 2.6 1.1 1.1c.2.2.2.4 0 .6l-5.1 5c-.2.2-.4.2-.6 0L14 16.4h-.1l-3.6 3.5c-.2.2-.4.2-.6 0l-5.1-5c-.2-.2-.2-.4 0-.6l1.1-1.1c.2-.2.4-.2.6 0l3.6 3.5h.1l3.6-3.5c.2-.2.4-.2.6 0l3.6 3.5h.1l3.6-3.5c.2-.2.4-.2.6 0Z'/%3E%3C/svg%3E",
  baseAccount:
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 28 28'%3E%3Crect width='28' height='28' rx='6' fill='%230000FF'/%3E%3Crect x='8' y='8' width='12' height='12' rx='1.5' fill='%23fff'/%3E%3C/svg%3E",
}
