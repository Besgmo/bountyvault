# Local setup

## Tools

- Gno **v1.8.0**: `gnoland`, `gnokey`, `gno` (from the [v1.8.0 release](https://github.com/gnolang/gno/releases) or
  built from source).
- A checkout of the `gnolang/gno` tag v1.8.0 (the chain loads the standard example packages from it).
- Node 24 (the unit tests use `module.registerHooks`).

Point the scripts at them:

```bash
export GNOROOT=/path/to/gno          # the checkout
export PATH="/path/to/bin:$PATH"     # gnoland, gnokey, gno
```

`scripts/*.mjs` also look for `tc/gno` and `tc/bin` inside `BV_WORK` (default `~/bountyvault-work`).

## Scripts

| Command | What it does |
|---|---|
| `node scripts/localnet.mjs` | New throwaway chain (`dev`) on `127.0.0.1:26657`, test keys, realm deployed. First start takes about a minute. |
| `node scripts/seed.mjs` | Sample bounties in several statuses. Made-up data. Needs a fresh chain. |
| `node scripts/e2e.mjs` | Signed journeys and refusals with balance checks; writes `docs/local-e2e-report.md`. Needs a fresh, unseeded chain. |
| `scripts/test.sh [-v -run B14]` | Contract tests. |
| `node scripts/snapshot.mjs` | Saves the local chain's answers for the read-only preview. |
| `node scripts/onyx.mjs status\|plan` | Read-only testnet check and the deployment plan. |
| `cd web && npm run dev` | The app on <http://127.0.0.1:4730> (`BV_DEV_SIGNER=1` for local test accounts). |
| `cd web && npm test` | Web unit tests. |
| `cd web && npm run build` | Production build; set `VITE_REALM_PATH`. `build:demo` builds the read-only preview. |

Local keys live in `BV_WORK/localnet/keys`, have an empty password and exist only for the throwaway chain.

## Configuration of the web app

| Variable | Default |
|---|---|
| `VITE_CHAIN_ID` | `onyx-1` |
| `VITE_CHAIN_NAME` | `Onyx testnet` |
| `VITE_RPC_URL` | `https://rpc.onyx.testnets.gno.land:443` |
| `VITE_GNOWEB_URL` | `https://onyx.testnets.gno.land` |
| `VITE_REALM_PATH` | empty until the realm is published |

None of these are secrets.

## Demo video

`node video/voice.mjs` (narration, [edge-tts](https://github.com/rany2/edge-tts), which sends the script text to
Microsoft's speech service), `node video/record.mjs` (Playwright with Chrome, a running dev server and a seeded local
chain), `node video/assemble.mjs` (ffmpeg).
