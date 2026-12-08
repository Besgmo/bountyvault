# Acceptance criteria

State on 8 December 2026. "Contract test" is `scripts/test.sh`; "local run" is
[local-e2e-report.md](local-e2e-report.md) (signed transactions on a throwaway chain, not Onyx).

| ID | Criterion | State | Proof |
|---|---|---|---|
| B01 | Creation with the correct deposit | pass | contract test, local run |
| B02 | Wrong or missing deposit refused | pass | contract tests, local run |
| B03 | Applications and assignment | pass | contract test, local run |
| B04 | No assignment after the work deadline | pass | contract test |
| B05 | Submission only by the worker, in time | pass | contract test |
| B06 | Acceptance pays the full reward | pass | contract test, local run |
| B07 | No second settlement | pass | contract test, local run |
| B08 | Cancel before assignment refunds | pass | contract test, local run |
| B09 | No cancel after assignment | pass | contract test, local run |
| B10 | Expiry refunds only after the deadline | pass | contract test |
| B11 | Review expiry pays the worker | pass | contract test |
| B12 | Dispute only by a party, in time | pass | contract test |
| B13 | Only the arbiter, valid amount and time | pass | contract test, local run |
| B14 | Fallback split after the dispute deadline | pass | contract test |
| B15 | Bounties do not touch each other's escrow | pass | contract test |
| B16 | Invalid operations change nothing | pass | contract test, local run |
| B17 | Onyx end to end with real hashes | pass | post, apply, assign, submit and pay, plus a cancel, through the app ([record](mcp-demo.md#run-on-onyx-8-december-2026)) |
| B18 | Wallet behaviour | **partly** | unit tests with a stand-in for Adena (network, rejection, pending, error, confirmation); with the real extension: connect, network switch and the seven signed calls of the Onyx run; rejection and error cases not tried there |

M01–M04: [mcp-demo.md](mcp-demo.md).

Also exercised through the app on the local chain (3 December): create, apply, assign, submit, approve, cancel,
dispute and arbiter split; dropdowns, date picker, search, light and dark themes; no sideways scroll at 360 px.
