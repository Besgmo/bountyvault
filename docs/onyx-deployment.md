# Publishing on Onyx

**Published on 8 December 2026** as `gno.land/r/g1kkhdtmwq825czwwhw34f5ws3h69qhv42rfj2cx/bountyvault` (block 1713508). The recorded journey of section 6
has started: the first bounty is on chain. Every step marked *developer* signs or accepts something and is done by the
developer, or only after their explicit approval.

Checked read-only on 4 December 2026: the node answers with chain id `onyx-1`, gas price 1 ugnot per 1000 gas, and
`r/sys/cla` says CLA enforcement is disabled.

## 0. Test accounts (developer)

Three different addresses are needed: **creator**, **worker**, **arbiter**. The deployer can be the creator or a
fourth one. Use new test accounts only, in Adena (for the app) and, for the deployer, in `gnokey`:

```bash
gnokey add bv-deployer        # you choose the password and keep the phrase; share neither
```

The address-based namespace `gno.land/r/<deployer address>/bountyvault` needs no registration.

## 1. Test GNOT (developer)

<https://faucet.gno.land>, network Onyx, one request per address (rate limited).

| Account | Needs about |
|---|---|
| deployer | 6 GNOT (deploy: 5.73 storage deposit + 0.055 fee) |
| creator | 3 GNOT (a 1 GNOT bounty, create 1.03, assign 0.36, approve 0.15) |
| worker | 1 GNOT (apply 0.39, submit 0.15) |
| arbiter | 0.5 GNOT (only for the dispute demonstration) |

## 2. Plan and check

```bash
node scripts/onyx.mjs status <deployer>
node scripts/onyx.mjs plan <deployer>
```

`plan` writes the package to `build/onyx-package` and prints the chain id, deploy path, signer, every file with its
size and SHA-256, the expected costs and the two `gnokey` commands. Contract tests must pass first
(`scripts/test.sh`).

## 3. Simulate, then publish (developer)

Run the printed command with `-simulate only` and read the result. Then run it without that flag. `-max-deposit`
caps the storage deposit. Note the transaction hash.

Gno may take a few seconds to enable a new package; if it is refused,
<https://gpas.latest.testnets.gno.land> says why.

## 4. Verify (read-only)

```bash
node scripts/onyx.mjs status <deployer>          # "published (...)"
gnokey query vm/qeval -data "gno.land/r/<deployer>/bountyvault.Stats()" -remote https://rpc.onyx.testnets.gno.land:443
```

Open `https://onyx.testnets.gno.land/r/<deployer>/bountyvault`. Compare the published source with the SHA-256 list
from `plan`.

## 5. The app

```powershell
cd web
$env:VITE_REALM_PATH='gno.land/r/<deployer>/bountyvault'
npm run build
```

Host `web/dist` anywhere static. Publishing it is the developer's decision.

## 6. The recorded journey, B17 and B18 (developer signs each step in Adena)

1. Creator: post a bounty of 1 test GNOT, arbiter set.
2. Worker: apply. 3. Creator: assign. 4. Worker: submit a link. 5. Creator: accept and pay.
6. Check: status `Paid`, escrow `0`, worker's balance up by 1 GNOT minus their own fees.
7. Optional: a second bounty through dispute and the arbiter's split, or a cancel before assignment.
8. Wallet behaviour: reject one request, switch Adena to another network and try to sign, and watch the pending and
   confirmed states.

Write the transaction hashes, addresses, balances and what was seen into [mcp-demo.md](mcp-demo.md). A step without
a real hash stays marked incomplete.

## 7. Submission

DoraHacks, Gnome Tavern: public repository, the realm path and gnoweb link, the web app link, the demo video, a
short description. Closes **18 December 2026, 01:00 UTC**. Put the build's page address into `ENTRY` in
`web/src/Hackathon.tsx` once it exists.
