'use strict';
const get = id => document.getElementById(id);
const all = query => [...document.querySelectorAll(query)];
const num = value => value.toLocaleString('en-US');
const rows = Campaign.rows();
const list = Campaign.audience(rows);
let state = Campaign.initial();
let noteLang = 'en', reportLang = 'en';

function go(id) {
  const target = get(id);
  target.focus({ preventScroll: true });
  target.scrollIntoView({ block: 'start' });
}

function renderChecks(v) {
  const later = state.revision === 2;
  const issues = [
    ['Audience', 'Repeated IDs, opt-outs and prior registrations.',
      `${num(list.eligible)} eligible after exclusions.`, 'Clean the list'],
    ['Istanbul time', later ? 'English changed to 17:00. Turkish still says 16:00.' :
      'Both drafts say 15:00. The calendar says 13:00 UTC.',
      `Both match ${v.utc} UTC · ${v.local} Istanbul.`, later ? 'Fix Turkish to 17:00' : 'Correct to 16:00'],
    ['Registration link', 'The button points to an old session.',
      'Correct session and three email tags.', 'Repair the link'],
    ['Product claim', 'There’s no study behind “40% fewer returns”.',
      'The copy explains what the demo shows.', 'Replace the claim'],
  ];
  get('checks-done').textContent = `${4-v.pending}/4 done`;
  get('items').innerHTML = issues.map(([title,problem,done,action],i) => {
    const ok = state.checks[i];
    return `<div class="issue ${ok?'fixed':''}"><span aria-hidden="true">${ok?'✓':'0'+(i+1)}</span>
      <div><h3>${title}</h3><p>${ok?done:problem}</p>
      <button id="fix-${i}" aria-label="${ok?'Undo '+(i===1?title:title.toLowerCase()):action}">${ok?'Undo':action}</button>
      ${i===0?'<button id="inspect" class="plain" aria-haspopup="dialog">Inspect rows ↗</button>':''}</div></div>`;
  }).join('');
  state.checks.forEach((_, index) => {
    get('fix-'+index).onclick = () => {
      act({type:'toggle',index});
      get('fix-'+index).focus({preventScroll:true});
    };
  });
  get('inspect').onclick = openAudit;
  const next = state.reviewed.en ? 'tr' : 'en';
  get('next').hidden = !v.ready || (state.reviewed.en && state.reviewed.tr);
  get('next').href = '#'+next;
  get('next').textContent = next==='en' ? 'Review English ↓' : 'Review Turkish ↓';
}

function proof(lang, v) {
  const tr = lang === 'tr', time = tr ? v.trTime : v.enTime;
  const [ , , linked, supported] = state.checks;
  const field = key => get(lang+'-'+key);
  const checked = state.reviewed[lang];
  get(lang).classList.toggle('checked',checked);
  get(lang).classList.toggle('outdated',state.revision===2 && time!==v.local);
  field('label').textContent = checked ? (tr?'✓ İncelendi':'✓ Reviewed') :
    time !== v.local ? (tr?'Saat hatalı':'Time mismatch') : (tr?'Taslak':'Draft');
  field('claim').textContent = tr ?
    (supported?'Tek bir siparişteki ürünleri iki depoya nasıl paylaştıracağınızı canlı göstereceğiz.':'İadeleri %40 azaltmanın yolunu göstereceğiz.') :
    (supported?'We’ll show you how to assign items from a single order to two warehouses.':'Join us to learn how to cut returns by 40%.');
  field('claim').classList.toggle('bad',!supported);
  field('time').textContent = v.utc+' UTC · '+time+(tr?' İstanbul':' Istanbul');
  field('time').classList.toggle('bad', time !== v.local);
  field('link').textContent = v.href;
  field('link').className = linked ? 'correct' : 'bad';
  field('review').disabled = !v.ready || checked;
  field('review').textContent = checked ? (tr?'✓ Türkçe incelendi':'✓ English reviewed') :
    (tr?'Türkçeyi inceledim':'Mark English reviewed');
}

function clientNote(v) {
  const tr = noteLang === 'tr', time = v.local;
  const enText = state.approved ?
    `Approval recorded for version ${state.revision} at ${time} Istanbul time. This simulation sends no emails.` :
    v.canApprove ? `Both invitations now show ${time} in Istanbul. We have ${num(list.eligible)} eligible contacts. Can you approve this version?` :
    v.ready ? 'Review each language before asking the client for approval.' :
    state.revision===2 && !state.checks[1] ? 'The Turkish copy still shows the original time. The previous approval has expired.' :
    'Resolve every open check before reviewing both invitations. Any edit clears both reviews and client approval.';
  const trText = state.approved ?
    `İstanbul saatiyle ${time} için ${state.revision}. sürümü onayladınız. Bu simülasyonda e-posta gönderilmez.` :
    v.canApprove ? `İki davette de İstanbul saatiyle ${time} yazıyor. Listede ${list.eligible.toLocaleString('tr-TR')} kişi var. Bu sürümü onaylıyor musunuz?` :
    v.ready ? 'Müşteriden onay istemeden önce iki metni de inceleyin.' :
    state.revision===2 && !state.checks[1] ? 'Türkçe davette hâlâ eski saat yazıyor. Önceki onay artık geçerli değil.' :
    'İki daveti de incelemeden önce tüm sorunları giderin. Her değişiklikte iki metni de yeniden incelemek ve tekrar onay almak gerekir.';
  get('note-language').textContent = tr ? 'English' : 'Türkçe';
  get('note').lang = noteLang;
  get('note').textContent = tr ? trText : enText;
}

function render() {
  const v = Campaign.view(state);
  const reviews = +state.reviewed.en + +state.reviewed.tr;
  const revised = state.revision===2;
  const label = state.approved ? 'Approved · simulation' : v.canApprove ? 'Ready for approval' :
    v.ready ? `${reviews}/2 reviewed` : `Hold · ${v.pending} open check${v.pending===1?'':'s'}`;
  get('flag').textContent = label;
  get('flag').className = v.ready ? 'clear' : '';
  get('signoff').classList.toggle('signed',state.approved);
  get('stamp').hidden = !state.approved;
  get('stamp').textContent = 'V'+state.revision+' approved';
  get('version').textContent = 'V'+state.revision;
  get('count').textContent = num(v.recipients)+(state.checks[0]?' eligible':' rows');
  get('calendar').textContent = `10 Feb · ${v.utc} UTC → ${v.local} Istanbul`;
  get('schedule').textContent = `Wednesday, 10 February 2027 · ${v.utc} UTC / ${v.local} Istanbul · 20 minutes.`;
  get('change').hidden = !revised;
  get('change').className = state.checks[1]?'resolved':'';
  get('change').innerHTML = '<strong>Client request · “Can we move it an hour later?”</strong>' +
    '<span>V1 approval withdrawn. ' + (!state.checks[1] ? 'EN 17:00 · TR 16:00. Fix the Turkish time.' :
      state.approved ? 'V2 approved at 17:00 Istanbul.' : 'EN and TR now match at 17:00. A fresh approval is required.')+'</span>';
  renderChecks(v);
  get('reviews').textContent = reviews+'/2 reviewed';
  for(const lang of ['en','tr']) proof(lang,v);
  clientNote(v);
  get('decision').textContent = state.approved ?
    (revised ? 'Both invitations are approved for 17:00.' : 'Approved. Now the client wants a change.') :
    v.canApprove ? 'Ready for the client.' : v.ready ? 'Check both language versions.' : 'Keep the invite on hold.';
  get('approve').disabled = !v.canApprove;
  get('approve').hidden = state.approved;
  get('later').hidden = !state.approved || revised;
  get('see-report').hidden = !state.approved || !revised;
  get('report').hidden = !state.approved;
  if (state.approved) {
    renderReport();
    showMetric(2);
  } else {
    get('text').textContent = '';
    get('metrics').replaceChildren();
    get('explanation').textContent = '';
  }
}

function act(action) {
  state = Campaign.reduce(state,action);
  render();
}

for (const lang of ['en','tr']) {
  get(lang+'-review').onclick = () => {
    act({type:'review',lang});
    if (Campaign.view(state).canApprove) go('signoff');
    else go(lang==='en'?'tr':'en');
  };
  get('report-'+lang).onclick = () => {
    reportLang = lang;
    renderReport();
  };
}
get('note-language').onclick = () => {
  noteLang = noteLang==='en'?'tr':'en';
  clientNote(Campaign.view(state));
};
get('approve').onclick = () => { act({type:'approve'}); go('signoff'); };
get('later').onclick = () => { act({type:'reschedule'}); go('desk'); };
get('reset').onclick = () => {
  noteLang = reportLang = 'en';
  act({type:'reset'});
  go('desk');
};
get('brief').onclick = () => get('briefing').showModal();

function openAudit() {
  const counts = [
    ['Imported rows',list.input],['Duplicate rows',-list.dupes],['Unique IDs',list.input-list.dupes],
    ['Opt-outs',-list.stops],['Already registered',-list.booked],['Eligible contacts',list.eligible],
  ];
  get('waterfall').innerHTML = counts.map(([label,n])=>`<div class="row"><span>${label}</span><b>${num(n)}</b></div>`).join('');
  get('apply').textContent = state.checks[0]?'Return to checklist':'Apply audience rules';
  example(41);
  get('audit').showModal();
}
function example(id) {
  const sample = rows.filter(r=>r.id===id);
  const {stops,booked} = Campaign.audience(sample);
  const why = stops ? 'Exclude. One opt-out overrides every other row, regardless of import order.' :
    booked ? 'Exclude. This person has already registered, even though the second row omits it.' :
    'Include once. Both records allow email and neither shows an existing registration.';
  for (const btn of all('[data-id]')) btn.setAttribute('aria-pressed',Number(btn.dataset.id)===id);
  get('example').innerHTML = `<table><thead><tr><th>Contact ID</th><th>Email allowed</th><th>Registered</th></tr></thead>
    <tbody>${sample.map(row=>`<tr><td>ID-${String(row.id).padStart(4,'0')}</td><td>${row.ok?'Yes':'No'}</td><td>${row.booked?'Yes':'No'}</td></tr>`).join('')}</tbody></table><p>${why}</p>`;
}
for (const btn of all('[data-id]')) btn.onclick = () => example(Number(btn.dataset.id));
get('apply').onclick = () => {
  get('audit').close();
  if (!state.checks[0]) act({type:'toggle',index:0});
  get('inspect').focus({preventScroll:true});
};

const m = Campaign.metrics();
const breakdown = [
  ['Attempted',m.attempted,`${num(list.input)} imported rows − ${list.dupes} repeats − ${list.stops} opt-outs − ${list.booked} prior registrations.`],
  ['Delivered',m.delivered,`${num(m.delivered)} of ${num(m.attempted)} attempts reached recipients (${m.deliveryRate}%). Investigate the ${m.failed} failed deliveries.`],
  ['Unique clickers',m.clickers,`${m.clickers} ÷ ${num(m.delivered)} delivered = ${m.clickRate.toFixed(1)}%. We don’t know why ${m.abandoned} clickers didn’t register.`],
  ['New sign-ups',m.registrations,`${m.registrations} ÷ ${m.clickers} clickers = ${m.registrationRate}%. The ${list.booked} people already registered are excluded.`],
];
function showMetric(index) {
  all('#metrics button').forEach((btn,i)=>btn.setAttribute('aria-pressed',i===index));
  get('explanation').textContent = breakdown[index][2];
}
function renderReport() {
  if (!state.approved) return;
  if (!get('metrics').childElementCount) {
    for (const [i,[name,value]] of breakdown.entries()) {
      const btn = document.createElement('button');
      btn.innerHTML = `<strong>${num(value)}</strong>${name}`;
      btn.onclick = () => showMetric(i);
      get('metrics').append(btn);
    }
  }
  for(const lang of ['en','tr']) get('report-'+lang).setAttribute('aria-pressed',lang===reportLang);
  get('text').lang = reportLang;
  get('text').textContent = Campaign.report(state,reportLang);
  get('save').lang = reportLang;
  get('save').textContent = reportLang==='tr'?'Türkçe raporu indir ↓':'Download English report ↓';
}
get('save').onclick = () => {
  const text = Campaign.report(state,reportLang);
  if (!text) return;
  const link = document.createElement('a');
  link.download = `invite-v${state.revision}-${reportLang}.txt`;
  link.href = URL.createObjectURL(new Blob([text],{type:'text/plain;charset=utf-8'}));
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};

for (const btn of all('.close')) btn.onclick = () => btn.closest('dialog').close();
const film = get('movie');
function playFrom(time) {
  if (!get('cinema').open) get('cinema').showModal();
  film.currentTime = time;
  film.play().catch(()=>{ /* Native controls are available if autoplay is restricted. */ });
}
get('cinema').onclose = () => film.pause();
get('film').onclick = () => playFrom(0);
const chapters = all('[data-time]');
for (const button of chapters) button.onclick = () => playFrom(Number(button.dataset.time));
film.ontimeupdate = () => {
  const current = chapters.filter(el=>Number(el.dataset.time)<=film.currentTime).pop();
  for(const el of chapters) el.setAttribute('aria-current',el===current);
};
render();
if (location.hash==='#film') playFrom(0);
