# Security and limits

A hackathon MVP for a testnet. **Not audited. Do not use it with real money.**

## What the realm enforces

- Callers are taken from the realm context, never from an argument. Money-bearing and role-bound calls must be direct
  calls from a user account.
- Each call is allowed only in its status and time window; final statuses accept nothing.
- Escrow is paid only to the bounty's creator and worker, in amounts that add up to the reward. No call takes a payout
  address. No owner, administrator, pause, upgrade or sweep function exists.
- State is written before coins are sent, in one transaction.
- Creator, worker and arbiter must be three different addresses; the arbiter cannot be changed and receives nothing.
- Terms and periods cannot be changed after creation.
- Text is length-checked, control characters are refused, submission links with unsafe schemes are refused, and
  `Render` escapes user text.

## What the web app does

Reads from the chain only. Signing goes through Adena (or, on the local chain only, a dev signer). It checks the
chain id again at the moment of signing, shows the function, coins and fee before asking, and reports success only
after the transaction is in a block without an error. It never asks for a private key or a seed phrase.

## Known limits

- **Quality cannot be judged on chain.** Acceptance is the creator's, disputes the arbiter's.
- **A silent creator means a paid worker.** If the creator neither accepts nor disputes within 48 hours of a
  submission, anyone can release the full reward, even for poor work.
- **The arbiter is trusted** within their 48 hours and can split the reward any way. Nothing checks that the arbiter
  is truly independent of either side: one person could control two of the three addresses.
- **The half-and-half fallback** is a compromise and can be gamed by whichever side prefers 50% to a decision.
- **Applications can be filled up.** A bounty takes 100; someone could occupy them with throwaway accounts, paying
  gas and a storage deposit for each.
- **Spam** costs only fees, deposits and the (refundable) reward.
- **Storage deposits are not returned**, because history is never deleted.
- **Everything is public**: task text, messages, reasons and links. Never put secrets or personal data in them.
- **Submitted links are unverified.** The app warns before they are opened.
- **No upgrade path.** A fix means a new realm at a new path; open bounties finish on the old one.
- **Finalization needs somebody to send it.** Nothing runs on a timer.
- **Only partly proven on Onyx and with the real Adena extension** ([acceptance.md](acceptance.md)). The `Finalize…`
  functions are proven by contract tests only, since a live run needs 48 hours (or the work deadline) to pass.

## Before any mainnet use

Independent contract review, a legal assessment, a documented dispute model, protection against application and
arbiter abuse, and a plan for upgrades.
