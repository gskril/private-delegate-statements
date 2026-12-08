'use client'

import {
  AlertCircle,
  Check,
  Copy,
  Eye,
  Loader2,
  MessageSquare,
  Shield,
} from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import { Suspense, useEffect, useState } from 'react'
import { formatEther } from 'viem/utils'
import {
  useConnection,
  useDisconnect,
  useEnsAvatar,
  useEnsName,
  useSwitchChain,
} from 'wagmi'
import { mainnet } from 'wagmi/chains'

import { useConnectModal } from '@/components/connect-modal'
import DashboardNav from '@/components/dashboard-nav'
import { JoinPoolsDialog } from '@/components/join-pools-dialog'
import { MembersDialog } from '@/components/members-dialog'
import StatementFeed from '@/components/statement-feed'
import StatementForm from '@/components/statement-form'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { usePools } from '@/hooks/usePools'
import { useVotingPower } from '@/hooks/useVotingPower'
import { cn, formatMinVotes, truncateAddress } from '@/lib/utils'

type Tab = 'create' | 'view'

export default function Dashboard() {
  return (
    <Suspense>
      <DashboardContent />
    </Suspense>
  )
}

function DashboardContent() {
  const { address, chainId } = useConnection()
  const disconnect = useDisconnect()
  const switchChain = useSwitchChain()
  const { openConnectModal } = useConnectModal()
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  const [tab, setTab] = useState<Tab>(
    (searchParams.get('tab') as Tab) || 'create'
  )

  const { data: ensName } = useEnsName({ address, chainId: mainnet.id })
  const { data: ensAvatar } = useEnsAvatar({
    name: ensName || undefined,
    chainId: mainnet.id,
  })
  const isWrongNetwork = !!address && chainId !== mainnet.id
  const { data: votingPower } = useVotingPower({ address })
  const pools = usePools(address)

  const hasUnjoinedPools = pools.data?.some(
    (pool) => !pool.joined && (votingPower || 0n) > pool.minVotes
  )

  return (
    <div className="min-h-screen">
      <DashboardNav />

      <main className="container mx-auto px-4 py-8">
        <div className="flex flex-col gap-8 lg:flex-row">
          <div className="w-full lg:w-1/4">
            <Card>
              <CardHeader>
                <CardTitle>Your Profile</CardTitle>
                <CardDescription>Manage your delegate identity</CardDescription>
              </CardHeader>
              <CardContent>
                {(() => {
                  if (address) {
                    return (
                      <>
                        <div className="mb-4 flex items-center gap-3">
                          <div
                            className={cn(
                              'flex h-12 w-12 items-center justify-center rounded-full bg-muted'
                            )}
                            style={
                              ensAvatar
                                ? {
                                    backgroundImage: `url(${ensAvatar})`,
                                    backgroundSize: 'cover',
                                    backgroundPosition: 'center',
                                    backgroundRepeat: 'no-repeat',
                                  }
                                : undefined
                            }
                          >
                            {!ensAvatar && (
                              <Shield className="h-6 w-6 text-muted-foreground" />
                            )}
                          </div>
                          <div>
                            <p className="font-medium">Anonymous Delegate</p>
                            <p className="text-sm text-muted-foreground">
                              Connected:{' '}
                              {ensName && ensName.length <= 16
                                ? ensName
                                : truncateAddress(address)}
                            </p>
                          </div>
                        </div>

                        {isWrongNetwork && (
                          <Alert variant="destructive" className="mb-4">
                            <AlertCircle className="h-4 w-4" />
                            <AlertTitle>Wrong network</AlertTitle>
                            <AlertDescription className="space-y-2">
                              <p>Switch your wallet to {mainnet.name}.</p>
                              <Button
                                size="sm"
                                className="w-full"
                                loading={switchChain.isPending}
                                disabled={switchChain.isPending}
                                onClick={() =>
                                  switchChain.mutate({ chainId: mainnet.id })
                                }
                              >
                                Switch to {mainnet.name}
                              </Button>
                              {switchChain.error && (
                                <p className="text-xs">
                                  {'shortMessage' in switchChain.error
                                    ? switchChain.error.shortMessage
                                    : switchChain.error.message}
                                </p>
                              )}
                            </AlertDescription>
                          </Alert>
                        )}

                        <div className="space-y-4">
                          <div>
                            <p className="text-sm text-muted-foreground">
                              Voting Power
                            </p>
                            <p className="font-medium">
                              {votingPower ? (
                                new Intl.NumberFormat('en-US').format(
                                  Number(formatEther(votingPower))
                                )
                              ) : (
                                <span>&nbsp;</span>
                              )}
                            </p>
                          </div>

                          <div className="flex flex-col gap-2">
                            <CopyAddressButton address={address} />
                            <Button
                              variant="outline"
                              className="w-full"
                              onClick={() => disconnect.mutate()}
                            >
                              Disconnect
                            </Button>
                          </div>
                        </div>
                      </>
                    )
                  }

                  return (
                    <Button className="w-full" onClick={openConnectModal}>
                      Connect
                    </Button>
                  )
                })()}
              </CardContent>
            </Card>

            <Card className="mt-6">
              <CardHeader>
                <CardTitle>Available Pools</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {pools.isLoading && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}

                {pools.data?.map((pool) => (
                  <div
                    key={pool.groupId}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <div className="h-3 w-3 rounded-full bg-green"></div>
                      <span>{formatMinVotes(pool.minVotes!)} Pool</span>
                    </div>
                    <MembersDialog pool={pool} />
                  </div>
                ))}

                {address && <JoinPoolsDialog disabled={!hasUnjoinedPools} />}
              </CardContent>
            </Card>
          </div>

          <div className="w-full lg:w-3/4">
            <Tabs
              defaultValue={tab}
              onValueChange={(value) => {
                setTab(value as Tab)
                const newSearchParams = new URLSearchParams(searchParams)
                newSearchParams.set('tab', value)
                router.push(`${pathname}?${newSearchParams.toString()}`)
              }}
              className="w-full"
            >
              <TabsList className="mb-8 grid grid-cols-2">
                <TabsTrigger value="create">
                  <MessageSquare className="mr-2 h-4 w-4" />
                  Make Statement
                </TabsTrigger>
                <TabsTrigger value="view">
                  <Eye className="mr-2 h-4 w-4" />
                  View Statements
                </TabsTrigger>
              </TabsList>

              <TabsContent value="create">
                <Card>
                  <CardHeader>
                    <CardTitle>Create Private Statement</CardTitle>
                    <CardDescription>
                      Your statement will be associated with your anonymity
                      pool, not your specific identity.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <StatementForm />
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="view">
                <Card>
                  <CardHeader>
                    <CardTitle>Recent Statements</CardTitle>
                    <CardDescription>
                      Browse statements from delegates across all anonymity
                      pools.
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <StatementFeed />
                  </CardContent>
                </Card>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </main>
    </div>
  )
}

function CopyAddressButton({ address }: { address: string }) {
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!copied) return
    const timeout = setTimeout(() => setCopied(false), 1500)
    return () => clearTimeout(timeout)
  }, [copied])

  return (
    <Button
      variant="outline"
      className="w-full"
      onClick={async () => {
        await navigator.clipboard.writeText(address)
        setCopied(true)
      }}
    >
      {copied ? <Check /> : <Copy />}
      {copied ? 'Copied' : 'Copy Address'}
    </Button>
  )
}
