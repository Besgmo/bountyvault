# BountyVault

Bounties with escrow on [Gno.land](https://gno.land). The creator sends the reward into a realm **before** work
starts, a contributor can check that it is there, and every way the money can leave is fixed when the bounty is
created.

Built for the Gnome Tavern Hackathon. An independent project: not made, endorsed or audited by Gno.land.

> **Unaudited hackathon build.** On mainnet GNOT is real money: use small amounts only. On the Onyx testnet the
> coins have no value.

## Live

- App: <https://bountyvault.quest> (reads and signs on Gno.land mainnet, `gnoland-1`)
- Mainnet realm: [`gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault`](https://gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault) (`gnoland-1`), submitted on
  13 December 2026 and enabled (state `live`, checked on 15 December 2026).
- New here? [Quick start](docs/quickstart.md)
- Demo video: <https://youtu.be/1bXWriF2JyM> (recorded on a local test chain, before the Onyx deployment)
- Hackathon entry: <https://dorahacks.io/build/53727>
- Testnet realm: [`gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault`](https://onyx.testnets.gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault) on Onyx (`onyx-1`)

## Check it on chain (read only)

- On mainnet: [the board](https://gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault), [money rules](https://gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault:rules)
- On the Onyx testnet, in GnoWeb: [the board](https://onyx.testnets.gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault), [a paid bounty](https://onyx.testnets.gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault:bounty/1), [money rules](https://onyx.testnets.gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault:rules)
- Read functions that return JSON: `GetBounty`, `ListBounties`, `ListByAccount`, `ListApplications`, `GetActivity`, `Stats`

```bash
gnokey query vm/qeval -data "gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault.Stats()" -remote https://rpc.gno.land:443
# the same on the Onyx testnet:
gnokey query vm/qeval -data "gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault.Stats()" -remote https://rpc.onyx.testnets.gno.land:443
```

## Status (15 December 2026)

| Part | State |
|---|---|
| Realm `contracts/r/bountyvault` | Done. 21 contract tests pass on Gno 1.8.0. |
| Local chain, end to end with signed transactions | 29 of 29 checks pass ([report](docs/local-e2e-report.md)). |
| Web app `web/` | Done, desktop and phone. 17 unit tests pass. |
| Onyx testnet deployment | Published on 8 December ([record](docs/mcp-demo.md)). |
| Gno.land mainnet deployment | Submitted on 13 December; enabled by the package approver (checked on 15 December). The site uses it. Demo bounty No. 1 (0.1 GNOT held in escrow) was posted there on 15 December. |
| Adena wallet | Post, apply, assign, submit, accept and cancel signed with the real extension on Onyx ([record](docs/mcp-demo.md#run-on-onyx-8-december-2026)). Disputes and deadline settlements ran in local tests only. |
| gnomcp | **Not run.** [Setup and CLI fallback](docs/mcp-demo.md). |

Test by test: [docs/acceptance.md](docs/acceptance.md).

## How money moves

| What happens | Worker gets | Creator gets |
|---|---|---|
| Creator accepts the submitted work | 100% | 0% |
| 48 h pass after submission with no acceptance and no dispute | 100% | 0% |
| Creator cancels before assigning anyone | 0% | 100% |
| Work deadline passes with nothing submitted | 0% | 100% |
| Dispute, the arbiter decides within 48 h | any share | the rest |
| Dispute, the arbiter does not decide in time | half, rounded down | the rest |

There is no administrator and no fee. A realm does not run on a clock: after a deadline somebody sends the matching
`Finalize…` call, and anyone may, because the recipients are already fixed.

```mermaid
stateDiagram-v2
    [*] --> Open
    Open --> Assigned: AssignWorker
    Open --> Cancelled: CancelOpenBounty
    Open --> Refunded: FinalizeExpired
    Assigned --> Submitted: SubmitWork
    Assigned --> Refunded: FinalizeExpired
    Submitted --> Paid: ApproveWork / FinalizeReview
    Submitted --> Disputed: OpenDispute
    Disputed --> Settled: ResolveDispute / FinalizeDispute
```

## Repository

```text
contracts/r/bountyvault/   the realm and its tests
web/                       React + TypeScript app (Adena), three.js scenes
scripts/                   local chain, sample data, end-to-end run, tests, Onyx plan
video/                     the demo video's script, recorder and assembler
docs/                      state machine, escrow, API, security, setup, deployment
```

## Run it locally

Needs Gno **v1.8.0** (`gnoland`, `gnokey`, `gno`) and a checkout of the same tag, plus Node 24. Details:
[docs/setup.md](docs/setup.md).

```bash
cd web && npm install && cd ..
node scripts/localnet.mjs          # terminal 1: a throwaway chain with the realm on it
node scripts/seed.mjs              # terminal 2: sample bounties (made-up data)
cd web && BV_DEV_SIGNER=1 npm run dev     # http://127.0.0.1:4730
```

PowerShell for the last line: `$env:BV_DEV_SIGNER='1'; npm run dev`.

With `BV_DEV_SIGNER=1` the dev server signs with throwaway keys of the local chain, so every role can be tried
without a wallet. It runs only in `vite dev`, answers only this computer and refuses any other chain.

### Tests

```bash
scripts/test.sh                    # 21 contract tests (GNOROOT set, gno on PATH)
cd web && npm test && npm run typecheck
node scripts/e2e.mjs               # on a fresh localnet, before seeding
```

## Onyx

`web/src/config.ts` points at mainnet by default; set `VITE_CHAIN_ID`, `VITE_CHAIN_NAME`, `VITE_RPC_URL` and
`VITE_GNOWEB_URL` to build against Onyx. Chain `onyx-1`, RPC `https://rpc.onyx.testnets.gno.land:443`.

```bash
node scripts/onyx.mjs status                  # read-only: is the testnet up, which chain id
node scripts/onyx.mjs plan <deployer g1...>   # exact path, package, hashes, costs and gnokey commands
```

The script never signs and holds no key. Publishing is the developer's own `gnokey` command. See
[docs/onyx-deployment.md](docs/onyx-deployment.md).

The web app targets the deployment above by default. For another one, give it the realm path at build time:
`VITE_REALM_PATH=gno.land/r/<address>/bountyvault npm run build`.

## Gno MCP and the CLI fallback

[gnomcp](https://github.com/gnoverse/gno-mcp) is optional developer tooling. Install a release binary (check its
checksum), then register it, for example in Claude Code:

```bash
claude mcp add gnomcp --scope user -- ~/.local/bin/gnomcp
```

Without it, the same checks run with `gnokey`:

```bash
RPC=https://rpc.onyx.testnets.gno.land:443
PKG=gno.land/r/<address>/bountyvault
gnokey query vm/qrender -data "$PKG:" -remote $RPC          # the board
gnokey query vm/qeval -data "$PKG.Stats()" -remote $RPC     # totals and escrow
gnokey query vm/qeval -data "$PKG.GetBounty(1)" -remote $RPC
gnokey query bank/balances/<g1...> -remote $RPC
```

Writes are ordinary `gnokey maketx call` commands ([docs/api.md](docs/api.md)). MCP writes would not replace testing
the wallet flow in the app. What has been run so far: [docs/mcp-demo.md](docs/mcp-demo.md).

## Security and limits

Permissions, amounts and states are enforced in the realm, not in the app; the app never asks for a key or a seed
phrase. What this version does **not** protect against is written down in [docs/security.md](docs/security.md).

## Licence

Code: [Apache-2.0](LICENSE). Archivo font: SIL OFL (`web/src/fonts/OFL-Archivo.txt`). Geist fonts: SIL OFL, from
npm. three.js: MIT. The Gno.land logo belongs to its owners and is shown only for the "built on Gno.land"
attribution.
