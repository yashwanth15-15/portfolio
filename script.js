import { bm25, browserEvent, desktopEvent, fuse, searchScenes, scoreModel, words } from './logic.js';
import { question, passages, semantic, reranked } from './sample.js';

const $ = (s) => document.querySelector(s);
const percent = (n) => (n === null ? 'None' : Math.round(n * 100) + '%');

// GraphMind: passage ranks across four stages
{
  const keyword = bm25(question, passages);
  const stages = [['Keyword', keyword], ['Meaning', semantic], ['Fused', fuse([keyword, semantic])], ['Reranked', reranked]];
  const cite = (id) => `<span class="cite">${id}</span>`;
  const steps = [
    ['Question', 'A student asks a question. Five passages from four course documents might help.'],
    ['Keyword', 'C ranks first because it repeats “page” and “fault”, but it is about lab paperwork. B shares no words with the question, so keyword search misses it.'],
    ['Meaning', 'Comparing meaning finds A and B, and puts the lab handout last.'],
    ['Fuse', 'Fusion adds up each passage’s two positions. A leads because both lists like it. C still sits above B.'],
    ['Rerank', 'A slower model reads each passage beside the question. B and A move to the top, and C drops to last.'],
    ['Answer', `The data the program needs is not in memory${cite('A')}, so it waits for a much slower read from disk${cite('B')}.`],
  ];
  let step = steps.length - 1;
  let picked = 'B';
  const svg = $('#ranks');

  function draw() {
    const w = svg.clientWidth, h = svg.clientHeight, r = 15;
    const x = (i) => 36 + (i * (w - 72)) / 3;
    const y = (rank) => 48 + (rank * (h - 48 - r - 3)) / (passages.length - 1);
    const visible = Math.min(step, stages.length);
    const lines = [], dots = [];
    for (const { id } of passages) {
      const on = id === picked ? ' on' : '';
      let previous = null;
      stages.forEach(([, list], i) => {
        const rank = list.indexOf(id);
        if (rank < 0) return;
        const off = i < visible ? '' : ' off';
        const [px, py] = [x(i), y(rank)];
        if (previous) {
          const mx = (previous[0] + px) / 2;
          const d = `<path class="${on}${off}" d="M${previous}C${mx},${previous[1]} ${mx},${py} ${px},${py}"/>`;
          on ? lines.push(d) : lines.unshift(d);
        }
        previous = [px, py];
        dots.push(`<g class="${on}${off}" data-id="${id}"><circle cx="${px}" cy="${py}" r="${r}"/><text x="${px}" y="${py + 5}">${id}</text></g>`);
      });
    }
    const heads = stages.map(([name], i) => `<text class="${i < visible ? '' : 'off'}" x="${x(i)}" y="16">${name}</text>`);
    svg.innerHTML = heads.join('') + lines.join('') + dots.join('');
    const shown = stages.slice(0, visible).map(([name, list]) => `${name}: ${list.join(', ')}`);
    svg.setAttribute('aria-label', shown.length ? `Passages in rank order. ${shown.join('. ')}.` : 'No passages ranked yet.');
  }

  function render() {
    document.querySelectorAll('.steps button').forEach((b, i) => {
      b.classList.toggle('done', i < step);
      i === step ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current');
    });
    document.querySelectorAll('.chips button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.id === picked));
    $('#step-text').innerHTML = steps[step][1];
    const p = passages.find((q) => q.id === picked);
    const terms = words(question);
    const text = p.text.replace(/[A-Za-z]+/g, (w) => (terms.includes(words(w)[0]) ? `<mark>${w}</mark>` : w));
    $('#passage-text').innerHTML = `<strong>${p.source}</strong><br>${text}`;
    draw();
  }

  $('.steps').innerHTML = steps.map(([name]) => `<button type="button">${name}</button>`).join('');
  $('.chips').innerHTML = passages.map(({ id }) => `<button type="button" data-id="${id}" aria-label="Passage ${id}">${id}</button>`).join('');
  $('.steps').addEventListener('click', (e) => {
    const i = [...e.currentTarget.children].indexOf(e.target);
    if (i >= 0) { step = i; render(); }
  });
  $('#graph-demo').addEventListener('click', (e) => {
    const hit = e.target.closest('[data-id]');
    if (hit) { picked = hit.dataset.id; render(); }
  });
  const resize = new ResizeObserver(draw);
  resize.observe(svg);
  render();
}

// Attrition: what accuracy hides
{
  const total = 100, leavers = 16;
  const caught = $('#caught'), alarms = $('#alarms');
  function render() {
    const c = +caught.value, f = +alarms.value;
    const m = scoreModel({ total, leavers, caught: c, falseAlarms: f });
    $('.people').innerHTML = Array.from({ length: total }, (_, i) =>
      `<i class="${i < leavers ? (i < c ? 'leaver caught' : 'leaver') : i < leavers + f ? 'alarm' : ''}"></i>`).join('');
    $('.people').setAttribute('aria-label', `100 employees. ${c} of 16 leavers found, ${f} people flagged by mistake.`);
    $('#caught-out').textContent = `${c} of ${leavers}`;
    $('#alarms-out').textContent = `${f} of ${total - leavers}`;
    for (const key of ['accuracy', 'recall', 'precision']) $('#' + key).textContent = percent(m[key]);
  }
  caught.addEventListener('input', render);
  alarms.addEventListener('input', render);
  render();
}

// Binary search: each step is one plain-data scene
{
  const values = [3, 8, 14, 21, 27, 35, 42, 58, 66];
  const select = $('#target');
  let scenes, at;
  function render() {
    const s = scenes[at], target = +select.value, v = values[s.mid];
    $('.cells').innerHTML = values.map((n, i) => {
      const state = i === s.mid ? (s.result === 'found' ? 'hit' : 'mid') : i < s.low || i > s.high ? 'out' : '';
      return `<li class="${state}">${n}</li>`;
    }).join('');
    $('#search-text').textContent = {
      found: `The middle value is ${v}. Found it in ${at + 1} ${at ? 'steps' : 'step'}.`,
      'go right': `The middle value is ${v}, which is less than ${target}. Drop it and everything to its left.`,
      'go left': `The middle value is ${v}, which is more than ${target}. Drop it and everything to its right.`,
      'not found': `Nothing is left to check, so ${target} is not in the list.`,
    }[s.result];
    $('#scene').textContent = JSON.stringify({ target, ...s }, null, 2);
    $('#search-back').disabled = at === 0;
    $('#search-next').textContent = at === scenes.length - 1 ? 'Start again' : 'Next step';
  }
  function load() { scenes = searchScenes({ values, target: +select.value }); at = 0; render(); }
  select.addEventListener('change', load);
  $('#search-back').addEventListener('click', () => { at--; render(); if (!at) $('#search-next').focus(); });
  $('#search-next').addEventListener('click', () => { at = (at + 1) % scenes.length; render(); });
  load();
}

// FocusGuard: what each tracker sees, and what it sends
{
  const activities = [
    {
      name: 'Editing code',
      path: 'C:\\Users\\sam\\apps\\Code.exe', title: 'app.py - D:\\work\\private-client', pid: 4312,
      text: 'The file name helps explain the activity. The folder and the path to the app do not, so they stay behind.',
    },
    {
      name: 'Reading web docs',
      url: 'https://developer.mozilla.org/en-US/docs/Web?search=grid', title: 'Web technology | MDN',
      text: 'The browser extension keeps the site, page and title. It drops the search text.',
    },
    {
      name: 'The same browser, seen by Windows',
      path: 'C:\\Program Files\\Google\\chrome.exe', title: 'Web technology | MDN', pid: 9120,
      text: 'The extension already covers this time. The Windows agent sends nothing, so the minutes aren’t counted twice.',
    },
    {
      name: 'Replying to an email',
      path: 'C:\\Office\\OUTLOOK.EXE', title: 'Re: Interview - asha@example.com', pid: 7788,
      text: 'The Windows agent replaces email addresses in window titles before it sends them.',
    },
  ];
  const picks = $('.picks');
  function render(at) {
    const a = activities[at];
    const sent = a.url ? browserEvent(a) : desktopEvent(a);
    const rows = a.url
      ? [['Address', a.url, sent.name + sent.pathname], ['Page title', a.title, sent.title]]
      : [['App', a.path, sent?.process], ['Window title', a.title, sent?.title], ['Process ID', a.pid, null]];
    const out = (v) => (v ? `<b>${v.replace('[redacted]', '<span>[redacted]</span>')}</b>` : '<em>Not sent</em>');
    $('.fields').innerHTML = '<div class="head"><span>Field</span><span>On your computer</span><span>Sent</span></div>' +
      rows.map(([field, raw, v]) => `<div><span>${field}</span>${v === raw ? `<span>${raw}</span>` : `<s>${raw}</s>`}${out(v)}</div>`).join('');
    $('#focus-text').textContent = a.text;
    [...picks.children].forEach((b, i) => b.setAttribute('aria-pressed', i === at));
    document.querySelectorAll('.flow li').forEach((li, i) => li.classList.toggle('off', !sent && i > 0));
  }
  picks.innerHTML = activities.map(({ name }) => `<button type="button">${name}</button>`).join('');
  picks.addEventListener('click', (e) => {
    const i = [...picks.children].indexOf(e.target);
    if (i >= 0) render(i);
  });
  render(0);
}
