package bountyvault

import (
	"strings"
	"testing"
	"time"

	"gno.land/p/nt/uassert/v0"
)

func TestReads(cur realm, t *testing.T) {
	c := newCast("reads")
	first := submitted(cur, c, 2*gnotU)
	second := create(cur, c, gnotU)

	one := GetBounty(first)
	uassert.True(t, strings.Contains(one, `"status":"Submitted"`), one)
	uassert.True(t, strings.Contains(one, `"reward":"2000000"`), one)
	uassert.True(t, strings.Contains(one, `"submissionRef":"https://example.org/pr/12"`), one)
	uassert.Equal(t, "null", GetBounty(999999))

	newest := ListBounties("", 0, 1)
	uassert.True(t, strings.Contains(newest, `"id":`+idString(second)), newest)
	uassert.True(t, strings.Contains(newest, `"next":`+idString(second)), newest)
	older := ListBounties("", second, 1)
	uassert.True(t, strings.Contains(older, `"id":`+idString(first)), older)

	open := ListBounties(StatusOpen, 0, 50)
	uassert.True(t, strings.Contains(open, `"id":`+idString(second)), open)
	uassert.False(t, strings.Contains(open, `"status":"Submitted"`), open)

	mine := ListByAccount(c.creator.String(), "creator", 0, 10)
	uassert.True(t, strings.Contains(mine, `"id":`+idString(first)), mine)
	uassert.True(t, strings.Contains(mine, `"id":`+idString(second)), mine)
	page := ListByAccount(c.creator.String(), "creator", second, 10)
	uassert.False(t, strings.Contains(page, `"id":`+idString(second)+`,`), page)
	work := ListByAccount(c.worker.String(), "worker", 0, 10)
	uassert.True(t, strings.Contains(work, `"id":`+idString(first)), work)
	uassert.Equal(t, `{"items":[],"next":0}`, ListByAccount(c.other.String(), "worker", 0, 10))

	apps := ListApplications(first, 0, 10)
	uassert.True(t, strings.Contains(apps, c.worker.String()), apps)

	log := GetActivity(first, 0, 2)
	uassert.True(t, strings.Contains(log, `"action":"created"`), log)
	uassert.True(t, strings.Contains(log, `"action":"assigned"`), log)
	uassert.True(t, strings.Contains(log, `"next":2`), log)
	rest := GetActivity(first, 2, 10)
	uassert.True(t, strings.Contains(rest, `"action":"submitted"`), rest)

	stats := Stats()
	uassert.True(t, strings.Contains(stats, `"escrowed":"`), stats)
	uassert.True(t, strings.Contains(stats, `"reviewPeriod":172800`), stats)
	uassert.True(t, strings.Contains(stats, `"address":"`+realmAddr.String()+`"`), stats)
}

func TestRenderEscapesUserText(cur realm, t *testing.T) {
	c := newCast("render")
	testing.SetRealm(who(c.creator))
	paying(ugnot(1500000))
	id := CreateBounty(cross(cur), `[pay me](https://evil.example) <b>`, "other",
		"line one\n# not a heading ünï", 1500000, c.arbiter.String(), time.Now().Unix()+3600)

	page := Render("bounty/" + idString(id))
	uassert.False(t, strings.Contains(page, "[pay me](https://evil.example)"), page)
	uassert.False(t, strings.Contains(page, "<b>"), page)
	uassert.False(t, strings.Contains(page, "\n# not a heading"), page)
	uassert.True(t, strings.Contains(page, "1.5 GNOT"), page)

	home := Render("")
	uassert.True(t, strings.Contains(home, "# BountyVault"), home)
	uassert.True(t, strings.Contains(home, "bountyvault:bounty/"+idString(id)), home)
	uassert.True(t, strings.Contains(Render("rules"), "half, rounded down"))
	uassert.True(t, strings.Contains(Render("bounty/abc"), "not found"))
	uassert.True(t, strings.Contains(Render("nope"), "Not found"))
	uassert.True(t, strings.Contains(GetBounty(id), `\u00fcn\u00ef`), GetBounty(id))
}

func TestGnotFormat(t *testing.T) {
	uassert.Equal(t, "0 GNOT", gnot(0))
	uassert.Equal(t, "10 GNOT", gnot(10000000))
	uassert.Equal(t, "0.000001 GNOT", gnot(1))
	uassert.Equal(t, "2.5 GNOT", gnot(2500000))
}
