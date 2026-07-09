# Stellar Stream Web

A Next.js app for real-time payment streaming on Stellar. Employers create payment streams to
employees and contractors; recipients watch their balance accrue by the second and withdraw
whenever they want.

## Tech stack

- [Next.js 14](https://nextjs.org/) (App Router) + TypeScript
- Tailwind CSS, dark mode by default
- [`@stellar/freighter-api`](https://github.com/stellar/freighter) for wallet connection
- [`@stellar/stellar-sdk`](https://github.com/stellar/js-stellar-sdk) for address validation and network config
- Recharts, date-fns

## Getting started

```bash
npm install
npm run dev
```

The app runs at `http://localhost:3000`. You'll need the [Freighter](https://www.freighter.app/)
browser extension installed to connect a wallet; everything else works without it.

```bash
npm run build   # production build
npm run lint    # ESLint
```

## How data flows

Every page talks to streams through a single seam: `lib/contracts.ts`'s `contractClient`, which
implements the `StreamContractClient` interface. Today that's `MockStreamContractClient` — an
in-memory, `localStorage`-backed implementation seeded with a handful of demo streams, so the
whole app (including wallet-gated pages) is fully interactive without any deployed contract.

To wire this up to the real [stellar-stream-contracts](https://github.com/<your-org>/stellar-stream-contracts)
Soroban contracts:

1. Implement `StreamContractClient` in a new file (e.g. `lib/contracts.soroban.ts`) using
   `@stellar/stellar-sdk` to build, sign (via `lib/freighter.ts`), and submit contract invocations.
2. Swap the `contractClient` export at the bottom of `lib/contracts.ts`.

No component or hook needs to change — they all depend on the interface, not the implementation.

### The live balance

The signature feature is `hooks/useLiveBalance.ts` + `components/stream/LiveBalance.tsx`:

- `useLiveBalance` fetches a stream and a chain-time anchor once, recomputes the authoritative
  withdrawable amount every second by extrapolating wall-clock time forward from that anchor, and
  re-syncs with the contract client every 30 seconds to correct drift and pick up
  withdrawals/cancellations from elsewhere.
- `LiveBalance` animates smoothly between those once-a-second ticks using `requestAnimationFrame`.
  Because the vesting schedule is linear, `baseline + ratePerSecond * elapsedSeconds` is exact
  between ticks, not an approximation — and the display always floors at the token's smallest
  unit and clamps to a `capRaw` upper bound, so it can never show more than the contract would
  actually pay out.

All vesting math lives in `lib/streaming.ts`, done in `BigInt` end to end, and must stay in sync
with the on-chain formula in stellar-stream-contracts.

## Project structure

```
app/                    Routes (landing, streams/new, streams/[id], sending, receiving)
components/
  wallet/                 Wallet connect + network selector
  stream/                 Stream display + actions (LiveBalance, WithdrawButton, CancelButton, ...)
  create/                 Create-stream form inputs
  ui/                     Generic primitives (Spinner, EmptyState, ErrorState, CopyButton)
  layout/                 NavBar
lib/                     Formatting, vesting math, Stellar/Freighter wrappers, contract client
hooks/                  Wallet, stream list/detail, and live balance hooks
types/                  Shared TypeScript types
```

## Links

- Contracts: https://github.com/<your-org>/stellar-stream-contracts
- API + docs: https://github.com/<your-org>/stellar-stream-api-docs

See [CONTRIBUTING.md](./CONTRIBUTING.md) for contribution guidelines.
