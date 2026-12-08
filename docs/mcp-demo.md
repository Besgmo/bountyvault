# Gno MCP record

**gnomcp has not been installed or run for this project yet.** Everything so far was done with the Gno CLI
(`gnoland`, `gnokey`, `gno` v1.8.0) on a local chain, plus read-only RPC queries to Onyx.

| Criterion | State |
|---|---|
| M01 `gno_status` confirms `onyx-1`; the package is `live` and readable | Incomplete. The chain id was confirmed with a plain RPC query; the package was published with `gnokey` and is readable over RPC. |
| M02 Local source matches the published package | Incomplete: not compared with gnomcp. |
| M03 Recorded escrow states and transaction hashes on Onyx | Incomplete: publishing and the first bounty are recorded below; the rest of the journey is not run. |
| M04 README has MCP setup and CLI fallback | Written in the README; the MCP side is unverified until the server is run. |

## Setup (not yet performed)

1. Download a release from <https://github.com/gnoverse/gno-mcp/releases>, verify its checksum, install it as
   `~/.local/bin/gnomcp`. Record the version here.
2. Claude Code: `claude mcp add gnomcp --scope user -- ~/.local/bin/gnomcp`, then `claude mcp list`.
   Codex CLI: `codex mcp add gnomcp -- ~/.local/bin/gnomcp`.
3. Profiles: `local` (`dev`, `http://127.0.0.1:26657`), `testnet` (`onyx-1`). Mainnet is read-only for this project.
4. Before any call: `gno_profile_list`, then `gno_status` on the chosen profile; stop on a chain id mismatch.

Every `gno_addpkg` and `gno_call` that writes: simulate first, show network, path, function, arguments, signer and
amount, and broadcast only after the developer's approval.

## To record

| Item | Value |
|---|---|
| gnomcp version | |
| Creator / worker / arbiter (public addresses) | `g1cplsmt0h7vr8rsluexq4y8j6gghx930ypjmezg` / `g1m8sx9zlhls2w2yrmqk8wm0dkgd5x43uldu4wcm` / `g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx` |
| Realm path | `gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault` |
| Deploy transaction | `PJS7N2WUJOxgnASeUxTLIfa29JNEH5jhoubpeIvVQt0=` (block 1713508), with `gnokey` |
| Create / apply / assign / submit / approve transactions | Create: `ghcEfcGcQgSbTrPENNOUvHpbEUZ/2XZfRK1h/b88C54=` (block 1713857), signed in Adena. The others are not run. |
| Bounty status and escrow after approval | |
| Balances before and after | |
