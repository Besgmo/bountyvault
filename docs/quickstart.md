# Quick start

BountyVault runs on the Onyx testnet. Test GNOT has no value.

## Set up once

1. Install [Adena](https://www.adena.app/) and create a wallet. Keep the seed phrase to yourself.
2. Open <https://bountyvault.quest> and press **Connect**. If the app shows **Switch network**, press it:
   it adds Onyx (`onyx-1`) to Adena.
3. Get test GNOT at <https://faucet.gno.land> (network Onyx). Keep a few GNOT spare for fees and the
   storage deposit.

Every action below opens a review panel. Press **Sign in Adena**, check the function and the amount in
Adena, and approve.

## Post a bounty (creator)

1. Press **Post a bounty**.
2. Fill in the title, category, task and acceptance criteria, reward and work deadline.
3. Enter an arbiter address: someone both sides can accept, not you.
4. Tick the rules, press **Review and fund**, then sign. The reward moves into the realm.

You can **Cancel and refund** until you assign a worker.

## Apply (contributor)

Open a bounty, write a few lines under **Why you**, press **Apply** and sign. Your message is public.

## Assign (creator)

Open your bounty, press **Assign** next to an applicant and sign. The bounty can no longer be cancelled.

## Submit work (worker)

Paste a link or hash under **Link or hash of the work**, press **Submit work** and sign.
Do this before the work deadline.

## Accept and pay (creator)

Press **Accept and pay** and sign. You have 48 hours after the submission to accept or open a dispute.

## If someone goes silent

Nothing moves by itself: after a deadline, anyone can send the transaction that settles the bounty.

| What happens | Who gets the reward |
|---|---|
| No submission by the work deadline | Creator |
| Creator silent for 48 hours after a submission | Worker |
| Dispute, arbiter decides within 48 hours | Split the arbiter sets |
| Dispute, arbiter silent | Half each |

Details: [states and deadlines](state-machine.md), [escrow accounting](escrow.md).
