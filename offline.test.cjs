'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const build = require('./build.cjs');

const read = (file, encoding = 'utf8') => readFileSync(join(__dirname, file), encoding);
const html = read('index.html');
// Strip the large payloads from markup checks and failure messages.
const page = html.replace(/;base64,[\w+/=]+/g, ';base64,');
const transcript = read('transcript.txt');

test('the standalone page matches a fresh in-memory build, including the sources', () => {
  assert.ok(html === build(), 'Run node build.cjs to refresh index.html');
  assert.doesNotMatch(page, /@@[A-Z]+@@/);
  for (const file of ['campaign.js', 'ui.js', 'style.css']) {
    assert.ok(page.includes(read(file)), 'Missing inline ' + file);
  }
});

test('only local anchors and embedded resources are active, with no submission or storage', () => {
  const policy = page.match(/http-equiv="Content-Security-Policy" content="([^"]+)"/i)?.[1];
  assert.ok(policy);
  const rules = policy.split(';').map(s => s.trim());
  for (const rule of ["default-src 'none'", "form-action 'none'", "base-uri 'none'",
    "script-src 'unsafe-inline'", "style-src 'unsafe-inline'", 'media-src data:', 'img-src data:']) {
    assert.ok(rules.includes(rule), 'Missing policy directive ' + rule);
  }
  assert.ok(!rules.some(s => s.startsWith('connect-src')));
  assert.doesNotMatch(page, /<(?:form|iframe|object|embed)\b|\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|localStorage|sessionStorage|indexedDB)\b|document\.cookie/i);
  for (const [, url] of page.matchAll(/<[a-z][^>]*?\s(?:href|src|poster)\s*=\s*["']([^"']+)["']/gi)) {
    assert.ok(url.startsWith('data:') || (url.startsWith('#') && page.includes('id="' + url.slice(1) + '"')), url);
  }
});

test('both subjects, language-specific times and individual review controls survive bundling', () => {
  const subjects = { en: 'One order, two warehouses. How do you split it?',
    tr: 'Tek sipariş, iki depo. Ürünleri nasıl paylaştırırsınız?' };
  for (const [lang, subject] of Object.entries(subjects)) {
    const article = page.split('<article id="' + lang + '"')[1]?.split('</article>')[0];
    assert.ok(article?.includes(subject));
    assert.ok(article.includes('id="' + lang + '-time"'));
    assert.ok(article.includes('id="' + lang + '-review"'));
  }
  assert.match(page, /<article id="tr"[^>]+lang="tr"/);
});

test('the embedded envelope and 60-second film match the standalone assets', () => {
  for (const [type, file] of [['image/svg+xml', 'artwork/invite.svg'], ['video/mp4', 'walkthrough.mp4']]) {
    assert.ok(html.includes('src="data:' + type + ';base64,' + read(file, 'base64') + '"'), file);
  }
  const movie = read('walkthrough.mp4', null);
  assert.equal(movie.toString('ascii', 4, 8), 'ftyp');
  // In this MP4's version 0 movie header, duration is expressed in timescale units.
  const header = movie.indexOf('mvhd');
  assert.ok(header > 0 && movie[header + 4] === 0);
  assert.equal(movie.readUInt32BE(header + 20) / movie.readUInt32BE(header + 16), 60);
});

test('all six chapter buttons correspond to the embedded transcript', () => {
  const times = [0, 8, 18, 28, 38, 50];
  assert.deepEqual(Array.from(page.matchAll(/data-time="(\d+)"/g), m => +m[1]), times);
  assert.deepEqual(Array.from(transcript.matchAll(/^00:(\d\d)\s/gm), m => +m[1]), times);
  assert.ok(page.includes(transcript.replaceAll('&', '&amp;').replaceAll('<', '&lt;')));
});

test('the 1280 × 640 cover has matching source dimensions and social metadata', () => {
  const file = 'artwork/before-the-invite-goes-out.png';
  const png = read(file, null);
  assert.equal(png.toString('ascii', 1, 4), 'PNG');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1280, 640]);
  assert.match(read('artwork/cover.svg'), /viewBox="0 0 1280 640"/);
  assert.ok(page.includes('property="og:image" content="https://maydalabs.github.io/before-the-invite-goes-out/' + file + '"'));
});
