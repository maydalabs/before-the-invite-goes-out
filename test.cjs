'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { initial, reduce, view, rows, audience, metrics, report } = require('./campaign.js');

const toggle = index => ({ type: 'toggle', index });
const review = lang => ({ type: 'review', lang });
const approve = { type: 'approve' };
const reschedule = { type: 'reschedule' };
const apply = (state, ...actions) => actions.reduce(reduce, state);
const corrected = () => [0, 1, 2, 3].map(toggle).reduce(reduce, initial());
const sign = state => apply(state, review('en'), review('tr'), approve);

test('the 2,400 fictional rows have 2,220 distinct IDs and 2,100 eligible contacts', () => {
  const data = rows();
  assert.equal(new Set(data.map(row => row.id)).size, 2220);
  assert.deepEqual(data.filter(row => row.id === 0), [
    { id: 0, ok: false, booked: false }, { id: 0, ok: true, booked: false },
  ]);
  const totals = { input: 2400, dupes: 180, stops: 70, booked: 50, eligible: 2100 };
  assert.deepEqual(audience(), totals);
  assert.deepEqual(audience(data.reverse()), totals);
});

test('merge duplicates by ID, respect any opt-out, then exclude prior registrations once', () => {
  const data = [
    { id: 1, ok: true, booked: true }, { id: 1, ok: false, booked: false },
    { id: 2, ok: true, booked: true }, { id: 2, ok: true, booked: false },
    { id: 3, ok: true, booked: false }, { id: 3, ok: true, booked: false },
    { id: 3, ok: true, booked: false }, { id: 4, booked: false },
  ];
  const totals = { input: 8, dupes: 4, stops: 2, booked: 1, eligible: 1 };
  assert.deepEqual(audience(data), totals);
  assert.deepEqual(audience(data.reverse()), totals);
  assert.deepEqual(audience([]), { input: 0, dupes: 0, stops: 0, booked: 0, eligible: 0 });
});

test('256 combinations of fixes, language reviews, approval and revision enforce the gates', () => {
  for (let mask = 0; mask < 256; mask++) {
    const bit = index => Boolean(mask & (1 << index));
    const checks = [0, 1, 2, 3].map(bit);
    const reviewed = { en: bit(4), tr: bit(5) };
    const approved = bit(6);
    const revision = bit(7) ? 2 : 1;
    const state = { checks, reviewed, approved, revision };
    const v = view(state);
    const ready = (mask & 15) === 15;
    const reviewedBoth = (mask & 63) === 63;
    assert.equal(v.pending, checks.filter(value => !value).length);
    assert.equal(v.ready, ready);
    assert.equal(v.canApprove, reviewedBoth && !approved);
    assert.equal(v.recipients, bit(0) ? 2100 : 2400);
    assert.equal(v.href, bit(2)
      ? 'https://events.example/split-orders?utm_source=customer_email&utm_medium=email&utm_campaign=split_orders'
      : 'https://events.example/old-session');
    assert.equal(v.enTime, revision === 2 ? '17:00' : bit(1) ? '16:00' : '15:00');
    assert.equal(v.trTime, bit(1) ? v.local : revision === 2 ? '16:00' : '15:00');
    for (const lang of ['en', 'tr']) {
      assert.equal(reduce(state, review(lang)).reviewed[lang], reviewed[lang] || ready);
      assert.equal(report(state, lang) !== null, reviewedBoth && approved);
    }
    assert.equal(reduce(state, approve).approved, approved || reviewedBoth);
    assert.equal(reduce(state, reschedule) !== state, revision === 1 && approved && reviewedBoth);
  }
});

test('neither review order nor repeat clicks allow a single-language approval', () => {
  for (const [first, second] of [['tr', 'en'], ['en', 'tr']]) {
    const once = reduce(corrected(), review(first));
    assert.equal(apply(once, review(first), approve, reschedule), once);
    assert.equal(apply(once, review(second), approve).approved, true);
  }
});

test('a change after approval leaves Turkish an hour behind and requires two new reviews', () => {
  const first = sign(corrected());
  const second = reduce(first, reschedule);
  assert.deepEqual(second, { ...initial(), revision: 2, checks: [true, false, true, true] });
  assert.equal(view(second).enTime, '17:00');
  assert.equal(view(second).trTime, '16:00');
  assert.equal(sign(second), second);
  assert.equal(report(second, 'en'), null);
  const fixed = reduce(second, toggle(1));
  assert.equal(view(fixed).trTime, '17:00');
  assert.equal(apply(fixed, review('tr'), approve).approved, false);
  const signedAgain = sign(fixed);
  assert.equal(signedAgain.approved, true);
  assert.equal(reduce(signedAgain, reschedule), signedAgain);
  assert.deepEqual(reduce(signedAgain, { type: 'reset' }), initial());
});

test('each correction or undo clears both reviews, approval and report access without mutating input', () => {
  const first = sign(corrected());
  const second = sign(apply(first, reschedule, toggle(1)));
  for (const state of [first, second]) {
    Object.freeze(state.checks);
    Object.freeze(state.reviewed);
    Object.freeze(state);
    for (let index = 0; index < 4; index++) {
      const undone = reduce(state, toggle(index));
      const redone = reduce(undone, toggle(index));
      assert.equal(view(undone).pending, 1);
      assert.equal(view(redone).ready, true);
      for (const version of [undone, redone]) {
        assert.deepEqual(version.reviewed, { en: false, tr: false });
        assert.equal(version.approved, false);
        assert.equal(report(version, 'tr'), null);
        assert.equal(report(version, 'en'), null);
      }
    }
  }
});

test('invalid actions, indices and locales leave state intact', () => {
  const state = corrected();
  for (const action of [{ type: 'unknown' }, toggle(-1), toggle(4), toggle(0.5), review('de')]) {
    assert.equal(reduce(state, action), state);
  }
  assert.equal(report(sign(state), 'de'), null);
});

test('both revisions correspond to Wednesday, 10 February 2027 in Istanbul', () => {
  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul', weekday: 'long', hour: '2-digit', minute: '2-digit',
  });
  for (const [revision, utc, local] of [[1, '13:00', '16:00'], [2, '14:00', '17:00']]) {
    const event = view({ ...initial(), revision });
    assert.equal(event.utc, utc);
    assert.equal(event.local, local);
    const date = new Date('2027-02-10T' + utc + ':00Z');
    assert.equal(fmt.format(date), 'Wednesday ' + local);
  }
});

test('click rate uses delivered mail and conversion uses unique clickers', () => {
  const m = metrics();
  assert.deepEqual(m, {
    attempted: audience().eligible, delivered: 2058, failed: 42, clickers: 144,
    registrations: 36, abandoned: 108, deliveryRate: 98, clickRate: 7, registrationRate: 25,
  });
  assert.equal(m.attempted, m.delivered + m.failed);
  assert.equal(m.clickers, m.registrations + m.abandoned);
  assert.equal(m.clickRate.toFixed(1), (100 * m.clickers / m.delivered).toFixed(1));
  assert.equal(m.registrationRate, 100 * m.registrations / m.clickers);
});

test('localized reports agree on schedule, counts, rates, uncertainty and proposed next experiment', () => {
  const first = sign(corrected());
  const second = sign(apply(first, reschedule, toggle(1)));
  for (const state of [first, second]) {
    const en = report(state, 'en'), tr = report(state, 'tr');
    const { utc, local } = view(state);
    for (const token of ['Hypothetical', '2,100', '2,058', '98%', '7.0%', '25%', 'don’t know', 'shorter']) {
      assert.ok(en.includes(token), token);
    }
    for (const token of ['Varsayımsal', '2.100', '2.058', '%98', '%7,0', '%25', 'bilmiyoruz', 'daha kısa']) {
      assert.ok(tr.includes(token), token);
    }
    for (const token of [utc, local, '42', '144', '36', '108', '50']) {
      assert.ok(en.includes(token) && tr.includes(token), token);
    }
  }
});
