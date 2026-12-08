# Local chain end to end

Run 2026-12-03T17:44:40.498Z with `node scripts/e2e.mjs` against a throwaway local chain (chain id `dev`).
**This is not Onyx.** The transaction hashes below exist only on that local chain.

- Realm: `gno.land/r/g1y6mjfqka806d9w9cggj5tavzxufvmj4lftfkvq/bountyvault`
- Escrow account: `g1ft9u3xwuhs0m5y3qxvggdt9jnh60eprlcgf03l`
- Deploy gas used: 49099907
- Result: 29 of 29 checks passed

## Checks

| Check | Result | Detail |
|---|---|---|
| create a bounty with 10 GNOT | pass | block 29 |
| the realm holds exactly the reward | pass |  |
| worker applies | pass | block 30 |
| creator assigns the worker | pass | block 31 |
| creator cannot cancel after assignment | pass | this bounty is Assigned, not Open |
| worker submits | pass | block 32 |
| a stranger cannot approve | pass | only the creator can approve the work |
| creator approves | pass | block 33 |
| the worker received exactly 10 GNOT | pass | 10000000 ugnot |
| the realm holds nothing of this bounty | pass |  |
| status Paid, escrow 0 | pass |  |
| no second payout | pass | this bounty is Paid, not Submitted |
| create a second bounty (3 GNOT) | pass | block 34 |
| creator cancels it | pass | block 35 |
| the creator got exactly 3 GNOT back, net of the costs of that call | pass | 2847800 ugnot + 152200 ugnot of gas and storage deposit |
| create a third bounty (8 GNOT) | pass | block 36 |
| worker applies | pass | block 37 |
| creator assigns | pass | block 38 |
| worker submits | pass | block 39 |
| creator disputes | pass | block 40 |
| the creator cannot decide it | pass | only the arbiter can resolve this dispute |
| arbiter gives the worker 6 of 8 GNOT | pass | block 41 |
| worker received 6 GNOT | pass |  |
| a deposit that differs from the reward is refused | pass | attached ugnot does not match the reward |
| coins on a call that takes none are refused | pass | this call does not take coins |
| an early finalize is refused | pass | cannot expire |
| nothing is left in escrow | pass | escrowed 0 |
| realm balance equals what it owes | pass |  |
| gnoweb page renders | pass |  |

## Signed transactions

| Step | Function | Signer | Block | Gas used | Gas fee + storage deposit | Hash (local chain) |
|---|---|---|---|---|---|---|
| create a bounty with 10 GNOT | `CreateBounty` | creator | 29 | 14997550 | 1030200ugnot | `WSLr8y8n+8FnhtveIYCJuIcG+3UIKVbsW5X9930KrF0=` |
| worker applies | `Apply` | worker | 30 | 9938152 | 389100ugnot | `b3SAA+RU2oKBvAs80IdWvdddBafnNbGpYoe+3SMlQgY=` |
| creator assigns the worker | `AssignWorker` | creator | 31 | 12273179 | 362500ugnot | `GhrFCuyxkNyuPi6DPdLBRU1qxEd0GEguRDDItbazphg=` |
| worker submits | `SubmitWork` | worker | 32 | 10544594 | 152800ugnot | `EMkoazr78OzVn9zHk6qFFmyqpi4Rc6yVX9s6s/4e4zw=` |
| creator approves | `ApproveWork` | creator | 33 | 9842028 | 145200ugnot | `8Q+aZ/WaFN0sfCyc2MpcLEwr65WHdjnH4MCTjoPDoQI=` |
| create a second bounty (3 GNOT) | `CreateBounty` | creator | 34 | 15371880 | 1024900ugnot | `MWC24lkEW9uBsjQbY7Rz1ooWRqWUagT52Zwlj9OBLxc=` |
| creator cancels it | `CancelOpenBounty` | creator | 35 | 9877631 | 152200ugnot | `3Oo/3q38tdvzGNPFBOwzoH21NDU0IexqzWnL2hQC6Cc=` |
| create a third bounty (8 GNOT) | `CreateBounty` | creator | 36 | 16853149 | 1026300ugnot | `LSsVDwkc/NG43ZbvYDxnNafhgRvFwlpE332QXtMXT44=` |
| worker applies | `Apply` | worker | 37 | 9695028 | 387900ugnot | `qonhHvN+NPBcdTQtW7of5bof8m1yedefULX0w8yPxsc=` |
| creator assigns | `AssignWorker` | creator | 38 | 12423044 | 363100ugnot | `gwrY77E86y89FsqdfV5bCZBYRMcZLBPHMrMVAl6t9RY=` |
| worker submits | `SubmitWork` | worker | 39 | 10863964 | 151700ugnot | `nTyepCR9BqUuKo+UwEINBApKLcZyg3GpLuwqmvCKmuU=` |
| creator disputes | `OpenDispute` | creator | 40 | 10097083 | 158600ugnot | `w/Towp+5F82VwJ8/aXt54GgJDPBF01tco+Kt0IrfB/M=` |
| arbiter gives the worker 6 of 8 GNOT | `ResolveDispute` | arbiter | 41 | 12237454 | 152800ugnot | `ey/rNXZiknH3XBWsksfdPQ7Ndy+wb/mTi2y0P39sF+Q=` |
