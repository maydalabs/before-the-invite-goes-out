'use strict';

const Campaign = (() => {
  function rows() {
    return Array.from({ length: 2400 }, (_, i) => ({
      id: i % 2220,
      ok: i >= 70,
      booked: i >= 70 && i < 120,
    }));
  }

  function audience(input = rows()) {
    const contacts = new Map();
    for (const row of input) {
      const prior = contacts.get(row.id);
      contacts.set(row.id, {
        ok: row.ok === true && (prior?.ok ?? true),
        booked: Boolean(row.booked || prior?.booked),
      });
    }
    // An opt-out takes precedence even when the same ID has also registered.
    let stops = 0, booked = 0;
    for (const contact of contacts.values()) {
      if (!contact.ok) stops++;
      else if (contact.booked) booked++;
    }
    return {
      input: input.length, dupes: input.length - contacts.size, stops, booked,
      eligible: contacts.size - stops - booked,
    };
  }

  const list = audience();
  const istanbul = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/Istanbul', hour: '2-digit', minute: '2-digit',
  });
  function event(utc) {
    return { utc, local: istanbul.format(new Date(`2027-02-10T${utc}:00Z`)) };
  }
  const original = event('13:00');
  const revised = event('14:00');

  function draft(checks, revision) {
    return { checks, reviewed: { en: false, tr: false }, revision, approved: false };
  }
  function initial() {
    return draft([false, false, false, false], 1);
  }

  function view({ checks, reviewed, revision, approved }) {
    const [clean, synchronized, linked] = checks;
    const pending = checks.filter(value => !value).length;
    const ready = pending === 0;
    const { utc, local } = revision === 1 ? original : revised;
    return {
      ready, pending, canApprove: ready && reviewed.en && reviewed.tr && !approved,
      href: linked
        ? 'https://events.example/split-orders?utm_source=customer_email&utm_medium=email&utm_campaign=split_orders'
        : 'https://events.example/old-session',
      utc, local,
      enTime: synchronized || revision === 2 ? local : '15:00',
      trTime: synchronized ? local : revision === 2 ? original.local : '15:00',
      recipients: clean ? list.eligible : list.input,
    };
  }

  function signed(state) {
    return state.approved && state.reviewed.en && state.reviewed.tr && view(state).ready;
  }

  function reduce(state, { type, index, lang }) {
    switch (type) {
      case 'toggle': {
        if (!Number.isInteger(index) || index < 0 || index >= state.checks.length) return state;
        const checks = state.checks.map((value, i) => i === index ? !value : value);
        return draft(checks, state.revision);
      }
      case 'review':
        if ((lang !== 'en' && lang !== 'tr') || state.reviewed[lang] || !view(state).ready) return state;
        return { ...state, reviewed: { ...state.reviewed, [lang]: true } };
      case 'approve':
        return view(state).canApprove ? { ...state, approved: true } : state;
      case 'reschedule':
        if (state.revision !== 1 || !signed(state)) return state;
        // The calendar change reaches English first. Turkish still has the old time.
        return draft([true, false, true, true], 2);
      case 'reset':
        return initial();
      default:
        return state;
    }
  }

  function metrics() {
    const attempted = list.eligible;
    const failed = 42, clickers = 144, registrations = 36;
    const delivered = attempted - failed;
    return {
      attempted, delivered, failed, clickers, registrations, abandoned: clickers - registrations,
      deliveryRate: 100 * delivered / attempted,
      clickRate: Math.round(1000 * clickers / delivered) / 10,
      registrationRate: 100 * registrations / clickers,
    };
  }

  function report(state, lang) {
    if (!signed(state) || (lang !== 'en' && lang !== 'tr')) return null;
    const { utc, local } = view(state);
    const m = metrics();
    const locale = lang === 'en' ? 'en-US' : 'tr-TR';
    const count = value => value.toLocaleString(locale);
    const rate = m.clickRate.toLocaleString(locale, { minimumFractionDigits: 1 });
    if (lang === 'tr') return [
      `Web semineri daveti · Varsayımsal sonuçlar\n10 Şubat 2027 · ${utc} UTC / ${local} İstanbul · Sürüm ${state.revision}`,
      `${count(m.attempted)} e-postanın ${count(m.delivered)} tanesi alıcıya ulaştı (%${m.deliveryRate}). ${m.failed} e-posta teslim edilemedi.`,
      `Bağlantıya ${m.clickers} farklı kişi tıkladı. E-postayı alanlar arasında tıklama oranı %${rate} oldu. Tıklayanlardan ${m.registrations} kişi kaydoldu (%${m.registrationRate}). Önceden kaydolan ${list.booked} kişi gönderim listesine ve yeni kayıt sayısına dahil edilmedi.`,
      `Tıklayan ${m.abandoned} kişinin neden kaydolmadığını bilmiyoruz. Önce teslim edilemeyen e-postaları inceleyelim. Bir sonraki etkinlikte benzer bir kitleyle daha kısa bir kayıt formunu test edelim.`,
    ].join('\n\n');
    return [
      `Webinar invitation · Hypothetical results\n10 February 2027 · ${utc} UTC / ${local} Istanbul · Version ${state.revision}`,
      `Of ${count(m.attempted)} attempted deliveries, ${count(m.delivered)} reached recipients (${m.deliveryRate}%). ${m.failed} failed.`,
      `${m.clickers} people clicked the link (${rate}% of those who received the email). Of those, ${m.registrations} registered (${m.registrationRate}%). The ${list.booked} people already registered were excluded from the mailing list and the count of new registrations.`,
      `We don’t know why ${m.abandoned} people clicked without registering. Let’s review the failed deliveries first, then test a shorter registration form with a similar audience at the next event.`,
    ].join('\n\n');
  }

  return { initial, reduce, view, rows, audience, metrics, report };
})();

if (typeof module !== 'undefined') module.exports = Campaign;
