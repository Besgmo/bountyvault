package bountyvault

import (
	"chain"
	"chain/banker"
	"chain/runtime"
	"strings"
	"testing"
	"time"

	"gno.land/p/nt/testutils/v0"
	"gno.land/p/nt/uassert/v0"
)

const gnotU int64 = 1000000

var realmAddr = chain.PackageAddress("gno.land/r/bountyvault/bountyvault")

type cast struct{ creator, worker, other, arbiter address }

// newCast gives every test its own accounts, so balances start at zero.
func newCast(tag string) cast {
	return cast{
		creator: testutils.TestAddress("c-" + tag),
		worker:  testutils.TestAddress("w-" + tag),
		other:   testutils.TestAddress("o-" + tag),
		arbiter: testutils.TestAddress("a-" + tag),
	}
}

// who clears attached coins and names a signing account. SetRealm acts on the
// frame that calls it, so every test writes testing.SetRealm(who(...)) itself.
func who(a address) runtime.Realm {
	testing.SetOriginSend(nil)
	return testing.NewUserRealm(a)
}

// paying makes the next call carry coins, put where the bank would put them.
func paying(coins chain.Coins) {
	testing.SetOriginSend(coins)
	testing.IssueCoins(realmAddr, coins)
}

func ugnot(n int64) chain.Coins { return chain.Coins{{Denom: "ugnot", Amount: n}} }

func balance(who address) int64 { return banker.NewReadonlyBanker().GetCoin(who, "ugnot") }

func later(seconds int64) { testing.SkipHeights(seconds/5 + 1) }

func create(cur realm, c cast, reward int64) uint64 {
	testing.SetRealm(who(c.creator))
	paying(ugnot(reward))
	id := CreateBounty(cross(cur), "Docs for a realm", "docs",
		"Write the documentation. Accepted when every exported function has an example.",
		reward, c.arbiter.String(), time.Now().Unix()+3*86400)
	testing.SetOriginSend(nil)
	return id
}

func assigned(cur realm, c cast, reward int64) uint64 {
	id := create(cur, c, reward)
	testing.SetRealm(who(c.worker))
	Apply(cross(cur), id, "I wrote the docs for two realms.")
	testing.SetRealm(who(c.creator))
	AssignWorker(cross(cur), id, c.worker.String())
	return id
}

func submitted(cur realm, c cast, reward int64) uint64 {
	id := assigned(cur, c, reward)
	testing.SetRealm(who(c.worker))
	SubmitWork(cross(cur), id, "https://example.org/pr/12")
	return id
}

func disputed(cur realm, c cast, reward int64) uint64 {
	id := submitted(cur, c, reward)
	testing.SetRealm(who(c.creator))
	OpenDispute(cross(cur), id, "Two functions have no example.")
	return id
}

// assertBooks checks the accounting invariants over the whole board. The test
// bank starts empty in every test while realm state carries over, so the
// balance check covers the bounties of the casts named here.
func assertBooks(t *testing.T, casts ...cast) {
	sum, owed := int64(0), int64(0)
	bounties.Iterate("", "", func(_ string, v any) bool {
		b := v.(*bounty)
		sum += b.escrow
		for _, c := range casts {
			if b.creator == c.creator {
				owed += b.escrow
			}
		}
		switch b.status {
		case StatusPaid, StatusSettled, StatusRefunded, StatusCancelled:
			uassert.Equal(t, int64(0), b.escrow, "terminal bounty still holds escrow")
			uassert.Equal(t, b.reward, b.workerPayout+b.creatorRefund, "split does not add up")
		default:
			uassert.Equal(t, b.reward, b.escrow, "live bounty must hold its whole reward")
		}
		return false
	})
	uassert.Equal(t, sum, escrowed, "escrow total drifted")
	uassert.Equal(t, owed, balance(realmAddr), "realm balance differs from what it owes")
}

func assertClosed(t *testing.T, id uint64, status string, toWorker, toCreator int64) {
	b := mustBounty(id)
	uassert.Equal(t, status, b.status)
	uassert.Equal(t, int64(0), b.escrow)
	uassert.Equal(t, toWorker, b.workerPayout)
	uassert.Equal(t, toCreator, b.creatorRefund)
}

func TestB01CreateWithDeposit(cur realm, t *testing.T) {
	c := newCast("b01")
	before := escrowed
	id := create(cur, c, 10*gnotU)
	b := mustBounty(id)
	uassert.Equal(t, StatusOpen, b.status)
	uassert.Equal(t, 10*gnotU, b.reward)
	uassert.Equal(t, 10*gnotU, b.escrow)
	uassert.Equal(t, before+10*gnotU, escrowed)
	uassert.Equal(t, c.creator, b.creator)
	uassert.Equal(t, c.arbiter, b.arbiter)
	assertBooks(t, c)
}

func TestB02BadDeposit(cur realm, t *testing.T) {
	c := newCast("b02")
	due := time.Now().Unix() + 86400
	last, held := lastID, escrowed
	call := func(reward int64) func() {
		return func() {
			CreateBounty(cross(cur), "T", "dev", "D", reward, c.arbiter.String(), due)
		}
	}
	testing.SetRealm(who(c.creator))
	uassert.AbortsWithMessage(t, cur, "send the reward in ugnot, and nothing else, with this call", call(5*gnotU))

	testing.SetRealm(who(c.creator))
	uassert.AbortsWithMessage(t, cur, "reward must be positive", call(0))

	testing.SetRealm(who(c.creator))
	paying(ugnot(4 * gnotU))
	uassert.AbortsWithMessage(t, cur, "attached ugnot does not match the reward", call(5*gnotU))

	testing.SetRealm(who(c.creator))
	paying(chain.Coins{{Denom: "ufoo", Amount: 5 * gnotU}})
	uassert.AbortsWithMessage(t, cur, "send the reward in ugnot, and nothing else, with this call", call(5*gnotU))

	testing.SetRealm(who(c.creator))
	paying(chain.Coins{{Denom: "ufoo", Amount: 1}, {Denom: "ugnot", Amount: 5 * gnotU}})
	uassert.AbortsWithMessage(t, cur, "send the reward in ugnot, and nothing else, with this call", call(5*gnotU))

	uassert.Equal(t, last, lastID, "no bounty may be created")
	uassert.Equal(t, held, escrowed)
}

func TestB02BadTerms(cur realm, t *testing.T) {
	c := newCast("b02t")
	now := time.Now().Unix()
	testing.SetRealm(who(c.creator))
	try := func(msg, title, category, desc, arbiter string, due int64) {
		paying(ugnot(gnotU))
		uassert.AbortsWithMessage(t, cur, msg, func() {
			CreateBounty(cross(cur), title, category, desc, gnotU, arbiter, due)
		})
	}
	arb := c.arbiter.String()
	try("title is required", "  ", "dev", "D", arb, now+86400)
	try("title is longer than 96 characters", strings.Repeat("é", 97), "dev", "D", arb, now+86400)
	try("title must be one line", "a\nb", "dev", "D", arb, now+86400)
	try("category must be dev, design, docs, community or other", "T", "art", "D", arb, now+86400)
	try("description is longer than 1000 characters", "T", "dev", strings.Repeat("a", 1001), arb, now+86400)
	try("arbiter is not a valid address", "T", "dev", "D", "g1nope", now+86400)
	try("the arbiter must not be the creator", "T", "dev", "D", c.creator.String(), now+86400)
	try("work deadline must be at least 10 minutes from now", "T", "dev", "D", arb, now+60)
	try("work deadline must be within 180 days", "T", "dev", "D", arb, now+181*86400)
}

func TestB03ApplyAndAssign(cur realm, t *testing.T) {
	c := newCast("b03")
	id := create(cur, c, 3*gnotU)

	testing.SetRealm(who(c.creator))
	uassert.AbortsWithMessage(t, cur, "the creator cannot apply to their own bounty", func() { Apply(cross(cur), id, "me") })
	testing.SetRealm(who(c.arbiter))
	uassert.AbortsWithMessage(t, cur, "the arbiter cannot apply to this bounty", func() { Apply(cross(cur), id, "me") })

	testing.SetRealm(who(c.worker))
	Apply(cross(cur), id, "First")
	uassert.AbortsWithMessage(t, cur, "you have already applied", func() { Apply(cross(cur), id, "Again") })
	testing.SetRealm(who(c.other))
	Apply(cross(cur), id, "Second")

	testing.SetRealm(who(c.other))
	uassert.AbortsWithMessage(t, cur, "only the creator can assign a worker", func() { AssignWorker(cross(cur), id, c.other.String()) })
	testing.SetRealm(who(c.creator))
	uassert.AbortsWithMessage(t, cur, "that address has not applied", func() {
		AssignWorker(cross(cur), id, testutils.TestAddress("stranger").String())
	})
	uassert.AbortsWithMessage(t, cur, "the worker must differ from the creator and the arbiter", func() {
		AssignWorker(cross(cur), id, c.arbiter.String())
	})
	AssignWorker(cross(cur), id, c.worker.String())

	b := mustBounty(id)
	uassert.Equal(t, StatusAssigned, b.status)
	uassert.Equal(t, c.worker, b.worker)
	uassert.Equal(t, 3*gnotU, b.escrow)
	uassert.AbortsWithMessage(t, cur, "this bounty is Assigned, not Open", func() { AssignWorker(cross(cur), id, c.other.String()) })
	testing.SetRealm(who(testutils.TestAddress("late")))
	uassert.AbortsWithMessage(t, cur, "this bounty is Assigned, not Open", func() { Apply(cross(cur), id, "late") })
	assertBooks(t, c)
}

func TestB04AssignAfterDeadline(cur realm, t *testing.T) {
	c := newCast("b04")
	id := create(cur, c, gnotU)
	testing.SetRealm(who(c.worker))
	Apply(cross(cur), id, "Ready")

	later(3 * 86400)
	testing.SetRealm(who(c.creator))
	uassert.AbortsWithMessage(t, cur, "the work deadline has passed", func() { AssignWorker(cross(cur), id, c.worker.String()) })
	testing.SetRealm(who(c.other))
	uassert.AbortsWithMessage(t, cur, "the work deadline has passed", func() { Apply(cross(cur), id, "late") })
	uassert.Equal(t, StatusOpen, mustBounty(id).status)
}

func TestB05Submit(cur realm, t *testing.T) {
	c := newCast("b05")
	id := assigned(cur, c, 2*gnotU)

	testing.SetRealm(who(c.other))
	uassert.AbortsWithMessage(t, cur, "only the assigned worker can submit", func() { SubmitWork(cross(cur), id, "https://example.org/x") })
	testing.SetRealm(who(c.worker))
	uassert.AbortsWithMessage(t, cur, "submission link must start with https:// or ipfs://", func() { SubmitWork(cross(cur), id, "http://example.org/x") })
	uassert.AbortsWithMessage(t, cur, "submission link must start with https:// or ipfs://", func() { SubmitWork(cross(cur), id, "javascript:alert(1)") })
	uassert.AbortsWithMessage(t, cur, "submission must be a single link or identifier without spaces", func() { SubmitWork(cross(cur), id, "two words") })

	SubmitWork(cross(cur), id, "sha256:9f86d081884c7d659a2feaa0c55ad015")
	b := mustBounty(id)
	uassert.Equal(t, StatusSubmitted, b.status)
	uassert.Equal(t, b.submittedAt+ReviewPeriod, b.reviewDeadline)

	late := newCast("b05late")
	id2 := assigned(cur, late, gnotU)
	later(3 * 86400)
	testing.SetRealm(who(late.worker))
	uassert.AbortsWithMessage(t, cur, "the work deadline has passed", func() { SubmitWork(cross(cur), id2, "https://example.org/x") })
	assertBooks(t, c, late)
}

func TestB06Approve(cur realm, t *testing.T) {
	c := newCast("b06")
	id := submitted(cur, c, 10*gnotU)
	held := balance(realmAddr)

	testing.SetRealm(who(c.worker))
	uassert.AbortsWithMessage(t, cur, "only the creator can approve the work", func() { ApproveWork(cross(cur), id) })
	testing.SetRealm(who(c.creator))
	ApproveWork(cross(cur), id)

	assertClosed(t, id, StatusPaid, 10*gnotU, 0)
	uassert.Equal(t, 10*gnotU, balance(c.worker))
	uassert.Equal(t, int64(0), balance(c.creator))
	uassert.Equal(t, held-10*gnotU, balance(realmAddr))
	assertBooks(t, c)
}

func TestB07NoSecondSettlement(cur realm, t *testing.T) {
	c := newCast("b07")
	id := submitted(cur, c, 4*gnotU)
	testing.SetRealm(who(c.creator))
	ApproveWork(cross(cur), id)
	held := balance(realmAddr)

	testing.SetRealm(who(c.creator))
	uassert.AbortsWithMessage(t, cur, "this bounty is Paid, not Submitted", func() { ApproveWork(cross(cur), id) })
	uassert.AbortsWithMessage(t, cur, "this bounty is Paid, not Open", func() { CancelOpenBounty(cross(cur), id) })
	uassert.AbortsWithMessage(t, cur, "this bounty is Paid, not Submitted", func() { OpenDispute(cross(cur), id, "r") })
	later(10 * 86400)
	testing.SetRealm(who(c.other))
	uassert.AbortsWithMessage(t, cur, "this bounty is Paid and cannot expire", func() { FinalizeExpired(cross(cur), id) })
	uassert.AbortsWithMessage(t, cur, "this bounty is Paid, not Submitted", func() { FinalizeReview(cross(cur), id) })
	uassert.AbortsWithMessage(t, cur, "this bounty is Paid, not Disputed", func() { FinalizeDispute(cross(cur), id) })
	testing.SetRealm(who(c.worker))
	uassert.AbortsWithMessage(t, cur, "this bounty is Paid, not Assigned", func() { SubmitWork(cross(cur), id, "https://example.org/y") })

	uassert.Equal(t, held, balance(realmAddr))
	uassert.Equal(t, 4*gnotU, balance(c.worker))
	assertBooks(t, c)
}

func TestB08Cancel(cur realm, t *testing.T) {
	c := newCast("b08")
	id := create(cur, c, 7*gnotU)
	testing.SetRealm(who(c.worker))
	Apply(cross(cur), id, "Ready")
	uassert.AbortsWithMessage(t, cur, "only the creator can cancel", func() { CancelOpenBounty(cross(cur), id) })

	testing.SetRealm(who(c.creator))
	CancelOpenBounty(cross(cur), id)
	assertClosed(t, id, StatusCancelled, 0, 7*gnotU)
	uassert.Equal(t, 7*gnotU, balance(c.creator))
	assertBooks(t, c)
}

func TestB09NoCancelAfterAssignment(cur realm, t *testing.T) {
	c := newCast("b09")
	id := assigned(cur, c, gnotU)
	testing.SetRealm(who(c.creator))
	uassert.AbortsWithMessage(t, cur, "this bounty is Assigned, not Open", func() { CancelOpenBounty(cross(cur), id) })
	uassert.Equal(t, gnotU, mustBounty(id).escrow)
}

func TestB10Expired(cur realm, t *testing.T) {
	c := newCast("b10")
	idAssigned := assigned(cur, c, 5*gnotU)
	idOpen := create(cur, c, 2*gnotU)

	testing.SetRealm(who(c.other))
	uassert.AbortsWithMessage(t, cur, "the work deadline has not passed", func() { FinalizeExpired(cross(cur), idAssigned) })

	later(3 * 86400)
	testing.SetRealm(who(c.other)) // any account may finalize
	FinalizeExpired(cross(cur), idAssigned)
	testing.SetRealm(who(c.other))
	FinalizeExpired(cross(cur), idOpen)

	assertClosed(t, idAssigned, StatusRefunded, 0, 5*gnotU)
	assertClosed(t, idOpen, StatusRefunded, 0, 2*gnotU)
	uassert.Equal(t, 7*gnotU, balance(c.creator))
	uassert.Equal(t, int64(0), balance(c.worker))
	uassert.Equal(t, int64(0), balance(c.other))
	assertBooks(t, c)
}

func TestB11ReviewExpired(cur realm, t *testing.T) {
	c := newCast("b11")
	id := submitted(cur, c, 6*gnotU)

	testing.SetRealm(who(c.other))
	uassert.AbortsWithMessage(t, cur, "the review period has not ended", func() { FinalizeReview(cross(cur), id) })

	later(ReviewPeriod)
	testing.SetRealm(who(c.creator))
	uassert.AbortsWithMessage(t, cur, "the review period has ended: use FinalizeReview", func() { ApproveWork(cross(cur), id) })
	uassert.AbortsWithMessage(t, cur, "the review period has ended", func() { OpenDispute(cross(cur), id, "too late") })

	testing.SetRealm(who(c.other))
	FinalizeReview(cross(cur), id)
	assertClosed(t, id, StatusPaid, 6*gnotU, 0)
	uassert.Equal(t, 6*gnotU, balance(c.worker))
	uassert.Equal(t, int64(0), balance(c.other))
	assertBooks(t, c)
}

func TestB12Dispute(cur realm, t *testing.T) {
	c := newCast("b12")
	early := assigned(cur, c, gnotU)
	testing.SetRealm(who(c.creator))
	uassert.AbortsWithMessage(t, cur, "this bounty is Assigned, not Submitted", func() { OpenDispute(cross(cur), early, "r") })

	id := submitted(cur, c, 3*gnotU)
	testing.SetRealm(who(c.other))
	uassert.AbortsWithMessage(t, cur, "only the creator or the worker can open a dispute", func() { OpenDispute(cross(cur), id, "r") })
	testing.SetRealm(who(c.arbiter))
	uassert.AbortsWithMessage(t, cur, "only the creator or the worker can open a dispute", func() { OpenDispute(cross(cur), id, "r") })
	testing.SetRealm(who(c.worker))
	uassert.AbortsWithMessage(t, cur, "reason is required", func() { OpenDispute(cross(cur), id, "  ") })
	OpenDispute(cross(cur), id, "No answer from the creator.")

	b := mustBounty(id)
	uassert.Equal(t, StatusDisputed, b.status)
	uassert.Equal(t, c.worker, b.disputedBy)
	uassert.True(t, b.disputeDeadline > 0)
	later(ReviewPeriod)
	testing.SetRealm(who(c.other))
	uassert.AbortsWithMessage(t, cur, "this bounty is Disputed, not Submitted", func() { FinalizeReview(cross(cur), id) })
	assertBooks(t, c)
}

func TestB13Arbitration(cur realm, t *testing.T) {
	c := newCast("b13")
	id := disputed(cur, c, 10*gnotU)

	testing.SetRealm(who(c.creator))
	uassert.AbortsWithMessage(t, cur, "only the arbiter can resolve this dispute", func() { ResolveDispute(cross(cur), id, 0, "mine") })
	testing.SetRealm(who(c.arbiter))
	uassert.AbortsWithMessage(t, cur, "worker amount must be between zero and the reward", func() { ResolveDispute(cross(cur), id, -1, "r") })
	uassert.AbortsWithMessage(t, cur, "worker amount must be between zero and the reward", func() { ResolveDispute(cross(cur), id, 10*gnotU+1, "r") })
	ResolveDispute(cross(cur), id, 7*gnotU, "Most of the work meets the criteria.")

	assertClosed(t, id, StatusSettled, 7*gnotU, 3*gnotU)
	uassert.Equal(t, 7*gnotU, balance(c.worker))
	uassert.Equal(t, 3*gnotU, balance(c.creator))
	uassert.Equal(t, int64(0), balance(c.arbiter), "the arbiter takes nothing")
	uassert.AbortsWithMessage(t, cur, "this bounty is Settled, not Disputed", func() { ResolveDispute(cross(cur), id, 0, "again") })

	late := newCast("b13late")
	id2 := disputed(cur, late, gnotU)
	later(DisputePeriod)
	testing.SetRealm(who(late.arbiter))
	uassert.AbortsWithMessage(t, cur, "the dispute period has ended: use FinalizeDispute", func() { ResolveDispute(cross(cur), id2, gnotU, "late") })
	assertBooks(t, c, late)
}

func TestB14Fallback(cur realm, t *testing.T) {
	c := newCast("b14")
	id := disputed(cur, c, 5*gnotU+1) // an odd amount

	testing.SetRealm(who(c.other))
	uassert.AbortsWithMessage(t, cur, "the dispute period has not ended", func() { FinalizeDispute(cross(cur), id) })
	later(DisputePeriod)
	testing.SetRealm(who(c.other))
	FinalizeDispute(cross(cur), id)

	half := (5*gnotU + 1) / 2
	assertClosed(t, id, StatusSettled, half, 5*gnotU+1-half)
	uassert.Equal(t, half, balance(c.worker))
	uassert.Equal(t, 5*gnotU+1-half, balance(c.creator))
	assertBooks(t, c)
}

func TestB15Independent(cur realm, t *testing.T) {
	a, b := newCast("b15a"), newCast("b15b")
	first := submitted(cur, a, 8*gnotU)
	second := submitted(cur, b, 9*gnotU)
	held := balance(realmAddr)

	testing.SetRealm(who(a.creator))
	ApproveWork(cross(cur), first)

	uassert.Equal(t, 9*gnotU, mustBounty(second).escrow)
	uassert.Equal(t, StatusSubmitted, mustBounty(second).status)
	uassert.Equal(t, held-8*gnotU, balance(realmAddr))
	testing.SetRealm(who(a.creator))
	uassert.AbortsWithMessage(t, cur, "only the creator can approve the work", func() { ApproveWork(cross(cur), second) })
	assertBooks(t, a, b)
}

func TestB16Refusals(cur realm, t *testing.T) {
	c := newCast("b16")
	id := create(cur, c, 2*gnotU)
	held, total := balance(realmAddr), escrowed

	// Coins on a call that takes none go back with the failed transaction.
	testing.SetRealm(who(c.worker))
	testing.SetOriginSend(ugnot(5))
	uassert.AbortsWithMessage(t, cur, "this call does not take coins", func() { Apply(cross(cur), id, "tip") })
	testing.SetRealm(who(c.creator))
	testing.SetOriginSend(ugnot(5))
	uassert.AbortsWithMessage(t, cur, "this call does not take coins", func() { CancelOpenBounty(cross(cur), id) })

	// A realm cannot act for a user.
	testing.SetRealm(testing.NewCodeRealm("gno.land/r/someone/proxy"))
	uassert.AbortsWithMessage(t, cur, "call this directly from your account", func() { CancelOpenBounty(cross(cur), id) })

	testing.SetRealm(who(c.other))
	uassert.AbortsWithMessage(t, cur, "bounty not found", func() { Apply(cross(cur), 999999, "x") })
	uassert.AbortsWithMessage(t, cur, "only the assigned worker can submit", func() { SubmitWork(cross(cur), id, "https://example.org/x") })

	uassert.Equal(t, held, balance(realmAddr))
	uassert.Equal(t, total, escrowed)
	uassert.Equal(t, StatusOpen, mustBounty(id).status)
	uassert.Equal(t, 0, len(mustBounty(id).applications))
	assertBooks(t, c)
}

func TestApplicationLimit(cur realm, t *testing.T) {
	c := newCast("limit")
	id := create(cur, c, gnotU)
	for i := 0; i < MaxApplications; i++ {
		testing.SetRealm(who(testutils.TestAddress("a" + idString(uint64(i)))))
		Apply(cross(cur), id, "in")
	}
	testing.SetRealm(who(testutils.TestAddress("one-too-many")))
	uassert.AbortsWithMessage(t, cur, "this bounty has reached its application limit", func() { Apply(cross(cur), id, "x") })
}
