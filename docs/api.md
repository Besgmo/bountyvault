# API

Package path: `gno.land/r/<namespace>/bountyvault`. Addresses are `g1…` strings, amounts `ugnot`, times unix
seconds.

## Transactions

| Function | Coins | Caller | Returns |
|---|---|---|---|
| `CreateBounty(title, category, description string, reward int64, arbiter string, workDeadline int64)` | exactly `reward` ugnot | creator | bounty id |
| `Apply(bountyID uint64, message string)` | none | candidate | |
| `AssignWorker(bountyID uint64, worker string)` | none | creator | |
| `SubmitWork(bountyID uint64, submissionRef string)` | none | worker | |
| `ApproveWork(bountyID uint64)` | none | creator | |
| `CancelOpenBounty(bountyID uint64)` | none | creator | |
| `OpenDispute(bountyID uint64, reason string)` | none | creator or worker | |
| `ResolveDispute(bountyID uint64, workerAmount int64, reason string)` | none | arbiter | |
| `FinalizeExpired(bountyID uint64)` | none | anyone | |
| `FinalizeReview(bountyID uint64)` | none | anyone | |
| `FinalizeDispute(bountyID uint64)` | none | anyone | |

When each is allowed: [state-machine.md](state-machine.md). A refused call aborts with a sentence, for example
`only the creator can approve the work` or `this bounty is Paid, not Submitted`.

Limits (characters): title 96 (one line), description 1000, application 400, reason 500, submission 300. Categories
`dev`, `design`, `docs`, `community`, `other`. Reward 1 to 10^15 ugnot. Submission: an `https://` or `ipfs://` link,
or an identifier such as a hash without spaces; other schemes are refused.

### With gnokey

```bash
gnokey maketx call -pkgpath "$PKG" -func CreateBounty \
  -args "Document the orchard realm" -args docs -args "Accepted when every function has an example." \
  -args 1000000 -args <arbiter g1...> -args <unix deadline> \
  -send 1000000ugnot -gas-fee 35000ugnot -gas-wanted 35000000 \
  -broadcast -chainid onyx-1 -remote https://rpc.onyx.testnets.gno.land:443 <creator key>
```

### Gas asked by the app

| Function | gas-wanted | Used on a local chain |
|---|---|---|
| `CreateBounty` | 35,000,000 | 15.0–16.9 M |
| `Apply` | 25,000,000 | 9.7–9.9 M |
| `AssignWorker` | 28,000,000 | 12.3–12.4 M |
| `SubmitWork` | 25,000,000 | 10.5–10.9 M |
| `ApproveWork` | 25,000,000 | 9.8 M |
| `CancelOpenBounty` | 25,000,000 | 9.9 M |
| `OpenDispute` | 25,000,000 | 10.1 M |
| `ResolveDispute` | 28,000,000 | 12.2 M |
| `Finalize…` | 25,000,000–28,000,000 | not measured (need 48 h) |

The fee is gas-wanted / 1000 in ugnot (Onyx gas price: 1 ugnot per 1000 gas).

## Reads

Free `vm/qeval` queries. Each returns one JSON string.

| Query | Returns |
|---|---|
| `GetBounty(id)` | the bounty, or `null` |
| `ListBounties(status, cursor, limit)` | newest first; `status` `""` for all |
| `ListByAccount(address, role, cursor, limit)` | `role`: `creator`, `applicant`, `worker`, `arbiter` |
| `ListApplications(id, cursor, limit)` | in the order they applied |
| `GetActivity(id, cursor, limit)` | history, oldest first |
| `Stats()` | realm address, counts, escrowed, paid out, refunded, periods, block time and height |
| `Height()` | block height |

Lists answer `{"items": [...], "next": n}`; pass `next` as the following `cursor`, `0` means the end. `limit` is at
most 50. A filtered list looks at no more than 200 bounties per call, so a page can be short or empty while `next`
is not 0: keep reading.

A bounty: `id, title, category, status, creator, worker, arbiter, reward, escrow, createdAt, workDeadline,
submittedAt, reviewDeadline, disputeDeadline, closedAt, workerPayout, creatorRefund, applications, now`; the full
form adds `description, submissionRef, disputeReason, disputedBy, resolutionReason, reviewPeriod, disputePeriod`,
the list form adds `excerpt`. Amounts are strings (they do not fit a JavaScript number); non-ASCII text is `\u`
escaped.

## Events

`BountyCreated(id, creator, arbiter, reward)`, `Applied(id, applicant)`, `Assigned(id, worker)`,
`Submitted(id, worker)`, `Disputed(id, by)`, and on settlement `Paid`, `Settled`, `Refunded` or `Cancelled`
`(id, action, toWorker, toCreator)`.

## gnoweb

`Render("")` lists the newest 25 bounties, `Render("bounty/<id>")` shows one, `Render("rules")` states how money
moves. User text is escaped; submitted links are shown as text, not as links.
