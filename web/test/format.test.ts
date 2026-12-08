import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gnot, isAddress, parseGnot, plural, short, span } from '../src/format.ts';

test('ugnot is written as GNOT without floating point', () => {
  assert.equal(gnot('10000000'), '10');
  assert.equal(gnot(1_500_000n), '1.5');
  assert.equal(gnot(1), '0.000001');
  assert.equal(gnot('1000000000000000'), '1,000,000,000');
  assert.equal(gnot(-2_000_000n), '−2');
});

test('an amount typed by a person becomes ugnot, or is refused', () => {
  assert.equal(parseGnot('12'), 12_000_000n);
  assert.equal(parseGnot(' 0.5 '), 500_000n);
  assert.equal(parseGnot('2,25'), 2_250_000n);
  assert.equal(parseGnot('0.000001'), 1n);
  for (const bad of ['', '0', '0.0', '-1', '1.0000001', '1e3', 'ten', '1 000']) {
    assert.equal(parseGnot(bad), null, JSON.stringify(bad));
  }
});

test('addresses, short forms, counts and time left', () => {
  const address = `g1${'a'.repeat(38)}`;
  assert.equal(isAddress(address), true);
  assert.equal(isAddress(`${address}a`), false);
  assert.equal(isAddress('cosmos1abc'), false);
  assert.equal(short(address), 'g1aaaa…aaaa');
  assert.equal(short(''), '—');
  assert.equal(span(30), 'under 1m');
  assert.equal(span(3_900), '1h 5m');
  assert.equal(span(2 * 86400 + 3600), '2d 1h');
  assert.equal(span(-5), 'under 1m');
  assert.equal(plural(1, 'bounty', 'bounties'), '1 bounty');
  assert.equal(plural(3, 'coin'), '3 coins');
});
