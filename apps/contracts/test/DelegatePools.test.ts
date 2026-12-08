import { Group } from '@semaphore-protocol/group'
import { Identity } from '@semaphore-protocol/identity'
import { generateProof, verifyProof } from '@semaphore-protocol/proof'
import { network } from 'hardhat'
import assert from 'node:assert/strict'
import { after, describe, it } from 'node:test'
import {
  encodeAbiParameters,
  formatEther,
  keccak256,
  toHex,
  zeroAddress,
} from 'viem'
import { parseEther } from 'viem/utils'

const account0 = '0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266' // deployer, owner, 0 votes
const account1 = '0x70997970C51812dc3A010C7d01b50e0d17dc79C8' // user with 0 votes
const account2 = '0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC' // user with 65k votes

const { viem, networkHelpers } = await network.create()
const { loadFixture } = networkHelpers

async function deploySemaphore() {
  const verifier = await viem.deployContract(
    '@semaphore-protocol/contracts/base/SemaphoreVerifier.sol:SemaphoreVerifier',
    []
  )

  const poseidon = await viem.deployContract(
    'poseidon-solidity/PoseidonT3.sol:PoseidonT3',
    []
  )

  const semaphore = await viem.deployContract(
    '@semaphore-protocol/contracts/Semaphore.sol:Semaphore',
    [verifier.address],
    {
      libraries: {
        PoseidonT3: poseidon.address,
      },
    }
  )

  // Create a group so the tests below are more readable (starting group won't be 0 anymore)
  await semaphore.write.createGroup()

  return { semaphore }
}

const deploy = async () => {
  const { semaphore } = await loadFixture(deploySemaphore)

  const mockToken = await viem.deployContract(
    'src/mocks/MockERC20.sol:MockERC20'
  )

  await mockToken.write.mint([account0, parseEther('65000')])
  await mockToken.write.delegate([account2])

  const contract = await viem.deployContract('DelegatePools', [
    mockToken.address, // _token
    account0, // _owner
    semaphore.address, // _semaphore
  ])

  return { contract, semaphore }
}

describe('Tests', function () {
  after(async () => {
    // snarkjs caches a bn128 curve backed by worker threads on globalThis.
    // Hardhat runs node:test in-process, so terminate it or the run never exits.
    const { curve_bn128 } = globalThis as {
      curve_bn128?: { terminate: () => Promise<void> } | null
    }
    await curve_bn128?.terminate()
  })

  it('should deploy semaphore and make sure it is working correctly', async function () {
    const { contract } = await loadFixture(deploy)
    assert.notEqual(await contract.read.semaphore(), zeroAddress)

    const semaphore = await viem.getContractAt(
      '@semaphore-protocol/contracts/Semaphore.sol:Semaphore',
      await contract.read.semaphore()
    )

    assert.equal(await semaphore.read.groupCounter(), 1n)

    await semaphore.write.createGroup()
    assert.equal(await semaphore.read.groupCounter(), 2n)
  })

  it('should return a token address', async function () {
    const { contract } = await loadFixture(deploy)

    const token = await contract.read.token()
    assert.notEqual(token, zeroAddress)
  })

  it('should create a pool', async function () {
    const { contract } = await loadFixture(deploy)

    const minVotes = parseEther('1000')

    const semaphoreGroupIdBefore = await contract.read.pools([minVotes])
    assert.equal(semaphoreGroupIdBefore, 0n)

    // Should not let a non-owner create a pool
    const unauthedCall = contract.write.createPool([minVotes], {
      account: account1,
    })
    await viem.assertions.revertWithCustomErrorWithArgs(
      unauthedCall,
      contract,
      'OwnableUnauthorizedAccount',
      [account1]
    )

    // Should let the owner create a pool
    await contract.write.createPool([minVotes])

    const semaphoreGroupIdAfter = await contract.read.pools([minVotes])
    assert.equal(semaphoreGroupIdAfter, 1n)
  })

  it('should let a user join a pool and verify a message from them', async function () {
    const { contract, semaphore } = await loadFixture(deploy)

    const identity = new Identity()
    const minVotes = parseEther('1000')
    await contract.write.createPool([minVotes])
    const groupId = await contract.read.pools([minVotes])

    const votes = await contract.read.getVotes([account2])
    assert.ok(
      Number(formatEther(votes)) > Number(formatEther(minVotes)),
      'account2 should have more votes than the pool minimum'
    )

    // Should fail because `account2` has less than 1000 votes
    const unauthedCall = contract.write.joinPool([
      minVotes,
      identity.commitment,
    ])
    await viem.assertions.revertWithCustomErrorWithArgs(
      unauthedCall,
      contract,
      'InsufficientVotes',
      [0n, minVotes]
    )

    // Should succeed because `account2` has more than 1000 votes
    await contract.write.joinPool([minVotes, identity.commitment], {
      account: account2,
    })

    // Create the group offline, generate a proof with a statement
    const group = new Group([identity.commitment])
    const scope = await semaphore.read.getMerkleTreeRoot([groupId])
    const statement =
      'This is a hot take about the DAO from a large delegate, without revealing which delegate'
    const proof = await generateProof(
      identity,
      group,
      keccak256(toHex(statement)),
      scope
    )

    const offchainVerified = await verifyProof(proof)
    assert.equal(offchainVerified, true)

    const encodedProof = encodeAbiParameters(
      [
        { name: 'merkleTreeDepth', type: 'uint256' },
        { name: 'merkleTreeRoot', type: 'uint256' },
        { name: 'nullifier', type: 'uint256' },
        { name: 'scope', type: 'uint256' },
        { name: 'points', type: 'uint256[8]' },
      ],
      [
        BigInt(proof.merkleTreeDepth),
        BigInt(proof.merkleTreeRoot),
        BigInt(proof.nullifier),
        scope,
        proof.points,
      ]
    )

    // Verify that the statement came from a member of the group
    const verified = await contract.read.verifyStatement([
      minVotes,
      statement,
      encodedProof,
    ])
    assert.equal(verified, true)

    // Verify that the proof is for a specific statement
    const notVerified = await contract.read.verifyStatement([
      minVotes,
      'proof is for a different statement',
      encodedProof,
    ])
    assert.equal(notVerified, false)

    // Try to generate a proof for a statement from a non-member, which should fail
    await assert.rejects(
      generateProof(
        new Identity(),
        group,
        keccak256(toHex('Some statement from a non-member')),
        scope
      ),
      /does not exist in this tree/
    )
  })

  it('should let a user join multiple pools', async function () {
    const { contract } = await loadFixture(deploy)

    const identity = new Identity()
    const minVotes = [parseEther('1000'), parseEther('2000')]

    for (const minVote of minVotes) {
      await contract.write.createPool([minVote])
    }

    await contract.write.joinPools([minVotes, identity.commitment], {
      account: account2,
    })
  })

  it('should not allow the same delegate to join pool multiple times', async function () {
    const { contract } = await loadFixture(deploy)

    const identity = new Identity()
    const minVotes = parseEther('1000')

    await contract.write.createPool([minVotes])
    await contract.write.joinPool([minVotes, identity.commitment], {
      account: account2,
    })

    const identity2 = new Identity()
    const join2 = contract.write.joinPool([minVotes, identity2.commitment], {
      account: account2,
    })

    await viem.assertions.revertWithCustomErrorWithArgs(
      join2,
      contract,
      'AlreadyJoined',
      [account2, minVotes]
    )
  })
})
