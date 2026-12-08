# Escrow accounting

Only `ugnot`, only integers (`int64`). 1 GNOT = 1,000,000 ugnot.

## Money in

`CreateBounty` takes the coins sent with the transaction and requires them to be **one coin, `ugnot`, exactly equal
to `reward`** (`unsafe.OriginSend()`). The `reward` argument alone is never trusted.

It must be a direct call from the signing account (`IsUserCall`). Through another realm or `maketx run`, the attached
coins might not be in this realm's balance, so such calls are refused.

Every other call refuses attached coins, so that coins cannot arrive without being recorded against a bounty.

## What is held

- `escrow` of a bounty is `reward` while it is not final and `0` afterwards.
- The realm's `escrowed` total is the sum of `escrow` over all bounties.
- Coins that reach the realm's address some other way (a plain bank send) belong to no bounty, are never paid out as
  anyone's reward, and cannot be withdrawn: there is no sweep function.

## Money out

One internal function, `settle`, ends a bounty:

1. refuses unless the bounty still holds its whole reward;
2. takes `toWorker` with `0 <= toWorker <= reward`; the creator gets `reward - toWorker`;
3. writes the split, zeroes the escrow and the totals, records the status;
4. only then sends the coins with `banker.NewBanker(banker.BankerTypeRealmSend, cur)`.

Recipients come from the bounty record. No call takes a payout address. A failed transfer aborts the whole
transaction, so state and balances change together or not at all.

For every final bounty `workerPayout + creatorRefund = reward` and `escrow = 0`.

## The fallback

If the arbiter is silent, the worker gets `reward / 2` with integer division (rounded down) and the creator the
rest. For 5 ugnot: 2 to the worker, 3 to the creator. It is a published compromise, not a fair court, and the app
shows it before a creator funds and before a candidate applies.

## What users pay besides the reward

Gas fees, and Gno's **storage deposit** (100 ugnot per byte of new state). Measured on a local chain:

| Call | Gas fee + storage deposit, about |
|---|---|
| `CreateBounty` | 1.03 GNOT |
| `Apply` | 0.39 GNOT |
| `AssignWorker` | 0.36 GNOT |
| `SubmitWork`, `ApproveWork`, others | 0.15 GNOT |

A storage deposit returns only when state is deleted, and this realm never deletes history: on Onyx these deposits
stay locked. They are not part of any reward.
