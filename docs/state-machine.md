# State machine

Eight statuses. `Paid`, `Settled`, `Refunded` and `Cancelled` are final: no call changes them again.

| From | Call | Who | When | To |
|---|---|---|---|---|
| — | `CreateBounty` | the creator's own account | deadline 10 min to 180 days ahead | `Open` |
| `Open` | `Apply` | anyone except creator and arbiter, once each, up to 100 | before the work deadline | `Open` |
| `Open` | `AssignWorker` | creator; the worker must have applied | before the work deadline | `Assigned` |
| `Open` | `CancelOpenBounty` | creator | any time while `Open` | `Cancelled` |
| `Assigned` | `SubmitWork` | the assigned worker | before the work deadline | `Submitted` |
| `Open`, `Assigned` | `FinalizeExpired` | anyone | at or after the work deadline | `Refunded` |
| `Submitted` | `ApproveWork` | creator | before the review deadline | `Paid` |
| `Submitted` | `OpenDispute` | creator or worker | before the review deadline | `Disputed` |
| `Submitted` | `FinalizeReview` | anyone | at or after the review deadline | `Paid` |
| `Disputed` | `ResolveDispute` | arbiter | before the dispute deadline | `Settled` |
| `Disputed` | `FinalizeDispute` | anyone | at or after the dispute deadline | `Settled` |

## Time

- Time is the block time (`time.Now()` in the realm), never the browser's clock.
- An action "before" a deadline needs `now < deadline`; a finalization needs `now >= deadline`. At the deadline
  itself only the finalization works.
- Review period: 48 hours from submission. Dispute period: 48 hours from the dispute. Both are constants.
- Nothing happens by itself at a deadline. Until somebody calls the finalization, the status stays and the coins stay
  in escrow; the app says whose move it is and offers the call to anyone.

## History

Every status change appends one entry (action, actor, time, block height, resulting status), readable with
`GetActivity`. An application does not change the status and is listed by `ListApplications`.
