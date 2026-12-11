// helpers compartilhados (sem innerHTML com dados do usuário -> evita XSS)
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c.nodeType ? c : document.createTextNode(String(c)));
  }
  return el;
}

// botão "Entrar com Google" + divisor "ou"
function googleButton(onclick) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 48 48'); svg.setAttribute('width', '20'); svg.setAttribute('height', '20');
  svg.innerHTML = '<path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.6 5.9c4.4-4.1 7-10.1 7-17.6z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.6-5.9c-2.1 1.4-4.9 2.3-8.3 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/>';
  const btn = h('button', { type: 'button', class: 'gbtn', onclick }, svg, 'Entrar com Google');
  return h('div', {}, h('div', { class: 'or' }, 'ou'), btn);
}

// substitui o conteúdo de um elemento aceitando arrays aninhados
const show = (root, ...items) => root.replaceChildren(...items.flat(Infinity).filter((x) => x && x.nodeType));

const fmtDate = (iso) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
const fmtAnswer = (v) => (Array.isArray(v) ? v.join(', ') : v === undefined ? '—' : String(v));

function toast(msg, isError) {
  const t = h('div', { class: 'toast' + (isError ? ' err' : '') }, msg);
  document.body.append(t);
  setTimeout(() => t.remove(), 3500);
}

function field(label, input) {
  return h('label', { class: 'field' }, h('span', {}, label), input);
}

// ---------- layout Futfisio ----------
function logo() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 48 56');
  svg.innerHTML = '<path d="M24 2 4 9v20c0 12 9 21 20 25 11-4 20-13 20-25V9z" fill="#000" stroke="#fff" stroke-width="3"/>' +
    '<path d="M24 8 9 13v16c0 9 6 16 15 20 9-4 15-11 15-20V13z" fill="none" stroke="#e8a35d" stroke-width="2"/>' +
    '<text x="24" y="35" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="700" font-size="20" fill="#fff">FF</text>';
  return svg;
}
const brand = () => h('span', { class: 'brand' }, logo(), h('b', {}, 'FUT', h('i', {}, 'FISIO')));

// topo preto com filete laranja + faixa de destaque; devolve { main, setHero }
function layout(root, { nav = [], right = [] } = {}) {
  const heroTitle = h('h1', {});
  const heroSub = h('p', {});
  const main = h('main', {});
  show(root,
    h('header', { class: 'topbar' }, h('div', { class: 'in' }, brand(), h('nav', {}, nav), h('div', { class: 'right' }, right))),
    h('section', { class: 'hero' }, h('div', { class: 'in' }, heroTitle, heroSub)),
    main);
  return { main, setHero(title, sub) { heroTitle.textContent = title; heroSub.textContent = sub || ''; } };
}

// seção com título e filete laranja
const section = (title, ...extras) => h('h2', { class: 'sec' }, title, extras);

// campo de resposta de uma pergunta (usado no formulário do atleta)
function questionInput(q, value) {
  if (q.type === 'text') return h('input', { type: 'text', name: q.id, value: value ?? '' });
  if (q.type === 'longtext') { const t = h('textarea', { name: q.id, rows: 4 }); t.value = value ?? ''; return t; }
  if (q.type === 'number') return h('input', { type: 'number', step: 'any', name: q.id, value: value ?? '' });
  if (q.type === 'scale') {
    const out = h('output', {}, value ?? '—');
    const r = h('input', { type: 'range', name: q.id, min: q.min, max: q.max, step: 1, value: value ?? Math.round((q.min + q.max) / 2) });
    r.dataset.touched = value != null ? '1' : '';
    r.addEventListener('input', () => { out.textContent = r.value; r.dataset.touched = '1'; });
    return h('div', { class: 'scale' }, h('small', {}, q.min), r, h('small', {}, q.max), out);
  }
  if (q.type === 'yesno' || q.type === 'choice')
    return h('div', { class: 'opts' }, (q.type === 'yesno' ? ['Sim', 'Não'] : q.options).map((o) =>
      h('label', { class: 'opt' }, h('input', { type: 'radio', name: q.id, value: o, checked: value === o }), o)));
  if (q.type === 'multi')
    return h('div', { class: 'opts' }, q.options.map((o) =>
      h('label', { class: 'opt' }, h('input', { type: 'checkbox', name: q.id, value: o, checked: Array.isArray(value) && value.includes(o) }), o)));
}

function readAnswers(form, root) {
  const answers = {};
  for (const q of form.questions) {
    const els = [...root.querySelectorAll(`[name="${q.id}"]`)];
    if (q.type === 'multi') answers[q.id] = els.filter((e) => e.checked).map((e) => e.value);
    else if (q.type === 'yesno' || q.type === 'choice') answers[q.id] = (els.find((e) => e.checked) || {}).value;
    else if (q.type === 'scale') answers[q.id] = els[0].dataset.touched ? els[0].value : undefined;
    else answers[q.id] = els[0].value;
  }
  return answers;
}

// exibe respostas lado a lado com as perguntas
function renderAnswers(form, answers) {
  return h('dl', { class: 'answers' }, form.questions.map((q) =>
    [h('dt', {}, q.label), h('dd', {}, fmtAnswer(answers[q.id]))]));
}
