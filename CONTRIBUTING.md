# Contributing

## Setup

```bash
npm install
npm run dev
```

Before opening a PR, make sure both pass:

```bash
npm run lint
npm run build
```

## Conventions

- **TypeScript strict mode** — no `any`, no unchecked non-null assertions. Prefer narrowing over casting.
- **Token amounts are always `BigInt`** (as strings in types/props, `bigint` in computation). Never do
  amount math in floating point except for display-only interpolation in `LiveBalance`, and never let
  a displayed balance exceed what `lib/streaming.ts` would compute on-chain — round down, not up.
- **The contract client is the only thing that talks to chain state.** Components and hooks call
  `contractClient` from `lib/contracts.ts`; they never construct Horizon/Soroban RPC calls directly.
  This keeps the mock and a future real implementation interchangeable.
- **Withdraw always re-checks on-chain state before submitting.** `WithdrawButton` calls
  `contractClient.getWithdrawable` right before sending a withdrawal — never trust the ticking
  client-side estimate for the actual transaction amount.
- **Dark mode is the only mode.** Don't add light-mode variants unless asked.
- No placeholder content or `TODO` comments in merged code — if something isn't finished, don't merge it.

## Commit style

Small, single-purpose commits (`feat: add X`, `fix: correct Y`, `chore: ...`). One logical change per
commit — a new component, a bug fix, a config change — rather than large mixed commits.

## Adding a real contract backend

See the "How data flows" section in [README.md](./README.md). In short: implement
`StreamContractClient` against the real Soroban contracts and swap the `contractClient` export in
`lib/contracts.ts`. Don't change component/hook call sites to work around a partial implementation —
implement the full interface.
