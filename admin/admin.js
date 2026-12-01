/* Painel do Nico's: login, resumo, reajuste em massa e histórico */

const FILES = { pizzas: 'data/prices.json', salao: 'data/cardapio.json' };
const PUBLIC_REPO = 'AngelV-c/Site_Nicos';

const CATS = [
  ['pizzas', 'Pizzas'], ['especiais', 'Especiais'], ['petiscos', 'Petiscos'], ['camaroes', 'Camarões'],
  ['peixes', 'Peixes'], ['carnes', 'Carnes'], ['frango', 'Frango'], ['massas', 'Massas'],
  ['vegetariano', 'Vegetariano'], ['saladas', 'Saladas'], ['lanches', 'Lanches'], ['kids', 'Kids'],
  ['sobremesas', 'Sobremesas'], ['bebidas', 'Bebidas'], ['porcoes', 'Porções'],
];
const CAT_LABEL = Object.fromEntries(CATS);

const PIZZA_LABELS = {
  trad_pm: 'Tradicional · PM 30cm', trad_pg: 'Tradicional · PG 35cm', trad_pgg: 'Tradicional · PGG 40cm',
  esp_pm: 'Especial · PM 30cm', esp_pg: 'Especial · PG 35cm', esp_pgg: 'Especial · PGG 40cm',
  doce_pm: 'Doce · PM 30cm', doce_pg: 'Doce · PG 35cm', doce_pgg: 'Doce · PGG 40cm',
};

const $ = (s) => document.querySelector(s);
let user = null;

/* ── Utilidades ───────────────────────────── */
function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

let toastTimer;
function toast(msg, isError) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.toggle('error', !!isError);
  t.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.hidden = true; }, isError ? 7000 : 4000);
}

function fmtDate(iso) {
  const d = new Date(iso);
  return isNaN(d) ? '' : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
}

function b64decode(b64) {
  const bin = atob(b64.replace(/\s/g, ''));
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function b64encode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

function displayName() {
  return (user && user.user_metadata && user.user_metadata.full_name) || (user && user.email) || '';
}

/* ── Acesso ao repositório (Git Gateway) ─── */
async function gw(path, opts = {}) {
  const jwt = await user.jwt();
  const res = await fetch('/.netlify/git/github' + path, {
    ...opts,
    headers: { Authorization: 'Bearer ' + jwt, 'Content-Type': 'application/json', ...(opts.headers || {}) },
  });
  if (!res.ok) {
    const err = new Error('GitHub ' + res.status);
    err.status = res.status;
    throw err;
  }
  return res.status === 204 ? null : res.json();
}

async function readFile(path, ref = 'main') {
  try {
    const d = await gw('/contents/' + path + '?ref=' + encodeURIComponent(ref));
    return { sha: d.sha, data: JSON.parse(b64decode(d.content)) };
  } catch (e) {
    if (e.status === 404) return null;
    throw e;
  }
}

async function writeFile(path, data, sha, message) {
  const body = {
    message,
    content: b64encode(JSON.stringify(data, null, 2) + '\n'),
    sha,
    branch: 'main',
    author: { name: displayName(), email: user.email },
  };
  return gw('/contents/' + path, { method: 'PUT', body: JSON.stringify(body) });
}

async function listCommits() {
  try {
    return await gw('/commits?path=data&sha=main&per_page=30');
  } catch (e) {
    const r = await fetch('https://api.github.com/repos/' + PUBLIC_REPO + '/commits?path=data&sha=main&per_page=30');
    if (!r.ok) throw e;
    return r.json();
  }
}

async function commitDetail(sha) {
  try {
    return await gw('/commits/' + sha);
  } catch (e) {
    const r = await fetch('https://api.github.com/repos/' + PUBLIC_REPO + '/commits/' + sha);
    if (!r.ok) throw e;
    return r.json();
  }
}

/* ── Preços ───────────────────────────────── */
const PRICE_RE = /^(a partir de )?R\$ ([\d.]+),(\d{2})$/;

function parsePrice(s) {
  const m = PRICE_RE.exec(String(s || '').trim());
  return m ? { prefix: m[1] || '', value: Number(m[2].replace(/\./g, '') + '.' + m[3]) } : null;
}

function money(v) {
  return v.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function adjust(v, pct, step) {
  const n = Math.round((v * (1 + pct / 100)) / step) * step;
  return Math.max(step, Number(n.toFixed(2)));
}

function adjustInline(text, pct, step) {
  return String(text || '').replace(/R\$(\s?)(\d+)(?:,(\d{2}))?/g, (all, sp, int, cents) => {
    const v = Number(int + '.' + (cents || '00'));
    const nv = adjust(v, pct, step);
    const out = cents || !Number.isInteger(nv) ? money(nv) : String(nv);
    return 'R$' + sp + out;
  });
}

/* ── Login ────────────────────────────────── */
function setUser(u) {
  user = u;
  $('#login-screen').hidden = !!u;
  $('#app').hidden = !u;
  if (!u) return;
  renderName();
  route();
  loadStatus();
}

function fullName() {
  return (user && user.user_metadata && user.user_metadata.full_name) || '';
}

function renderName() {
  const name = fullName();
  $('#user-email').textContent = name ? name + ' · ' + user.email : user.email;
  $('#greeting').textContent = name ? 'Olá, ' + name.split(' ')[0] : 'Olá!';
  $('#name-card').hidden = !!name;
}

async function saveName(ev) {
  ev.preventDefault();
  const name = $('#name-input').value.trim().replace(/\s+/g, ' ');
  if (!name) return;
  try {
    user = await user.update({ data: { full_name: name } });
    renderName();
    toast('Pronto! Suas alterações vão aparecer como "' + name + '".');
  } catch (e) {
    toast('Não foi possível salvar o nome. Tente novamente.', true);
  }
}

/* ── Navegação ────────────────────────────── */
function route() {
  if (!user || /_token=/.test(location.hash)) return;
  const tab = ['inicio', 'reajuste', 'historico'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'inicio';
  document.querySelectorAll('.page').forEach((p) => { p.hidden = p.id !== 'page-' + tab; });
  document.querySelectorAll('.tabs a').forEach((a) => a.classList.toggle('active', a.dataset.tab === tab));
  if (tab === 'historico') loadHistory();
  window.scrollTo(0, 0);
}

/* ── Resumo ───────────────────────────────── */
let statusTimer;
async function loadStatus() {
  clearTimeout(statusTimer);
  let inSync = true;
  for (const [key, path] of Object.entries(FILES)) {
    try {
      const repo = await readFile(path);
      const d = repo ? repo.data : {};
      $('#st-' + key).textContent = d.atualizado_em ? fmtDate(d.atualizado_em) : 'Sem registro ainda';
      $('#st-' + key + '-by').textContent = d.atualizado_por ? 'por ' + d.atualizado_por : '';
      const live = await fetch('/' + path + '?v=' + Date.now()).then((r) => (r.ok ? r.json() : null)).catch(() => null);
      if (!live || JSON.stringify(live) !== JSON.stringify(d)) inSync = false;
    } catch (e) {
      $('#st-' + key).textContent = 'Não foi possível ler';
      inSync = null;
    }
  }
  const el = $('#st-site');
  if (inSync === null) {
    el.innerHTML = '<span class="dot"></span> Indisponível';
  } else if (inSync) {
    el.innerHTML = '<span class="dot ok"></span> Atualizado';
    $('#st-site-hint').textContent = 'O site mostra os preços mais recentes.';
  } else {
    el.innerHTML = '<span class="dot busy"></span> Publicando…';
    $('#st-site-hint').textContent = 'As últimas alterações estão sendo publicadas (cerca de 2 minutos).';
    statusTimer = setTimeout(loadStatus, 15000);
  }
}

/* ── Reajuste ─────────────────────────────── */
let plan = null;

function renderChips() {
  $('#cat-chips').innerHTML = CATS.map(([k, l]) =>
    '<label class="chip"><input type="checkbox" value="' + k + '" /><span>' + esc(l) + '</span></label>').join('');
}

function invalidatePlan() {
  plan = null;
  $('#btn-apply').disabled = true;
  $('#preview-wrap').hidden = true;
}

async function buildPlan() {
  const cats = [...document.querySelectorAll('#cat-chips input:checked')].map((i) => i.value);
  const pct = Number(String($('#pct').value).replace(',', '.'));
  const step = Number($('#round').value);
  const incDet = $('#inc-det').checked;
  if (!cats.length) throw new Error('Escolha pelo menos uma categoria.');
  if (!pct || !isFinite(pct) || pct <= -90 || pct > 300) throw new Error('Informe uma porcentagem válida (ex: 10 ou -5).');

  const changes = [];
  const files = {};

  if (cats.includes('pizzas')) {
    const f = await readFile(FILES.pizzas);
    const data = structuredClone(f.data);
    for (const k of Object.keys(PIZZA_LABELS)) {
      const old = Number(data[k]);
      const nv = Math.round(adjust(old, pct, Math.max(step, 1)));
      if (nv !== old) {
        changes.push({ cat: 'Pizzas', item: PIZZA_LABELS[k], before: 'R$ ' + old, after: 'R$ ' + nv, up: nv > old });
        data[k] = nv;
      }
    }
    files.pizzas = { sha: f.sha, data };
  }

  const salaoCats = cats.filter((c) => c !== 'pizzas');
  if (salaoCats.length) {
    const f = await readFile(FILES.salao);
    const data = structuredClone(f.data);
    for (const cat of salaoCats) {
      for (const item of data[cat] || []) {
        const p = parsePrice(item.preco);
        if (p) {
          const nv = adjust(p.value, pct, step);
          const after = p.prefix + 'R$ ' + money(nv);
          if (after !== item.preco) {
            changes.push({ cat: CAT_LABEL[cat], item: item.nome, before: item.preco, after, up: nv > p.value });
            item.preco = after;
          }
        }
        if (incDet && item.detalhes_pt) {
          const before = item.detalhes_pt;
          for (const f of ['detalhes_pt', 'detalhes_en', 'detalhes_es']) {
            if (item[f]) item[f] = adjustInline(item[f], pct, step);
          }
          if (item.detalhes_pt !== before) {
            changes.push({ cat: CAT_LABEL[cat], item: item.nome + ' (descrição)', before, after: item.detalhes_pt, up: pct > 0, long: true });
          }
        }
      }
    }
    files.salao = { sha: f.sha, data };
  }

  return { cats, pct, changes, files };
}

function renderPlan(p) {
  $('#preview-count').textContent = '· ' + p.changes.length + (p.changes.length === 1 ? ' alteração' : ' alterações');
  $('#preview-body').innerHTML = p.changes.length
    ? p.changes.map((c) => c.long
      ? '<tr><td>' + esc(c.cat) + '</td><td colspan="3"><div>' + esc(c.item) + '</div>' +
        '<div class="small old">' + esc(c.before) + '</div>' +
        '<div class="small ' + (c.up ? 'up' : 'down') + '">' + esc(c.after) + '</div></td></tr>'
      : '<tr><td>' + esc(c.cat) + '</td><td>' + esc(c.item) + '</td>' +
        '<td class="num old">' + esc(c.before) + '</td>' +
        '<td class="num ' + (c.up ? 'up' : 'down') + '">' + esc(c.after) + '</td></tr>').join('')
    : '<tr><td colspan="4" class="muted">Nenhum preço muda com essa porcentagem e arredondamento.</td></tr>';
  $('#preview-wrap').hidden = false;
  $('#btn-apply').disabled = !p.changes.length;
}

async function onPreview() {
  const btn = $('#btn-preview');
  btn.disabled = true;
  btn.textContent = 'Calculando…';
  try {
    plan = await buildPlan();
    renderPlan(plan);
    $('#preview-wrap').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (e) {
    invalidatePlan();
    toast(e.message, true);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Ver prévia';
  }
}

async function onApply() {
  if (!plan || !plan.changes.length) return;
  const sign = plan.pct > 0 ? '+' : '';
  const names = plan.cats.map((c) => CAT_LABEL[c]).join(', ');
  if (!confirm('Aplicar reajuste de ' + sign + plan.pct + '% em ' + plan.changes.length + ' preços?\n\nCategorias: ' + names)) return;

  const btn = $('#btn-apply');
  btn.disabled = true;
  btn.textContent = 'Publicando…';
  const now = new Date().toISOString();
  const msg = 'Reajuste de ' + sign + plan.pct + '% (' + names + ') por ' + displayName();
  try {
    for (const key of Object.keys(plan.files)) {
      const f = plan.files[key];
      f.data.atualizado_por = displayName();
      f.data.atualizado_em = now;
      await writeFile(FILES[key], f.data, f.sha, msg);
    }
    toast('Reajuste publicado. O site atualiza em cerca de 2 minutos.');
    invalidatePlan();
    location.hash = '#inicio';
    loadStatus();
  } catch (e) {
    toast(e.status === 409
      ? 'Os preços foram alterados por outra pessoa enquanto você revisava. Clique em "Ver prévia" de novo.'
      : 'Não foi possível publicar (' + e.message + '). Tente novamente.', true);
    invalidatePlan();
  } finally {
    btn.textContent = 'Aplicar reajuste';
  }
}

/* ── Histórico ────────────────────────────── */
async function fileAt(path, ref) {
  try {
    return await readFile(path, ref);
  } catch (e) {
    const r = await fetch('https://raw.githubusercontent.com/' + PUBLIC_REPO + '/' + ref + '/' + path);
    return r.ok ? { data: await r.json() } : null;
  }
}

function diffFiles(path, a, b) {
  const out = [];
  if (!b) return out;
  if (path === FILES.pizzas) {
    for (const [k, label] of Object.entries(PIZZA_LABELS)) {
      const ov = a ? a[k] : undefined;
      if (ov !== b[k]) out.push({ label: 'Pizza ' + label, before: ov == null ? '' : 'R$ ' + ov, after: 'R$ ' + b[k] });
    }
  } else {
    const old = {};
    if (a) Object.values(a).forEach((v) => Array.isArray(v) && v.forEach((i) => { old[i.id] = i; }));
    Object.entries(b).forEach(([cat, items]) => {
      if (!Array.isArray(items)) return;
      items.forEach((i) => {
        const o = old[i.id] || {};
        if (o.preco !== i.preco) out.push({ label: i.nome + ' (' + (CAT_LABEL[cat] || cat) + ')', before: o.preco || '', after: i.preco });
        if (o.nome && o.nome !== i.nome) out.push({ label: 'Nome alterado', before: o.nome, after: i.nome });
        if (o.detalhes_pt !== i.detalhes_pt && (o.detalhes_pt || i.detalhes_pt)) out.push({ label: i.nome + ' (descrição)', before: o.detalhes_pt || '', after: i.detalhes_pt || '' });
      });
    });
  }
  return out;
}

async function commitChanges(c) {
  const det = await commitDetail(c.sha);
  const parent = c.parents && c.parents[0] && c.parents[0].sha;
  const paths = (det.files || []).map((f) => f.filename).filter((f) => Object.values(FILES).includes(f));
  const lines = [];
  for (const p of paths) {
    const [a, b] = await Promise.all([parent ? fileAt(p, parent) : null, fileAt(p, c.sha)]);
    lines.push(...diffFiles(p, a && a.data, b && b.data));
  }
  return { lines, paths, parent };
}

let historyLoaded = false;
async function loadHistory(force) {
  if (historyLoaded && !force) return;
  const box = $('#history');
  box.innerHTML = '<p class="muted">Carregando…</p>';
  try {
    const commits = await listCommits();
    historyLoaded = true;
    if (!commits.length) {
      box.innerHTML = '<p class="muted">Nenhuma alteração registrada ainda.</p>';
      return;
    }
    box.innerHTML = '';
    commits.forEach((c, idx) => {
      const a = c.commit.author || {};
      const el = document.createElement('article');
      el.className = 'h-item';
      el.innerHTML =
        '<div class="h-head"><div>' +
          '<div class="h-who">' + esc(a.name || 'Desconhecido') + (idx === 0 ? '<span class="badge">mais recente</span>' : '') + '</div>' +
          '<div class="h-when">' + esc(fmtDate(a.date)) + (a.email ? ' · ' + esc(a.email) : '') + '</div>' +
          '<p class="h-msg">' + esc((c.commit.message || '').split('\n')[0]) + '</p>' +
        '</div><div class="h-actions">' +
          '<button class="btn btn-ghost btn-sm" data-act="diff">Ver alterações</button>' +
          (idx === 0 ? '<button class="btn btn-danger btn-sm" data-act="undo">Desfazer</button>' : '') +
        '</div></div><div class="h-diff" hidden></div>';
      el.querySelector('[data-act=diff]').addEventListener('click', (ev) => toggleDiff(c, el, ev.currentTarget));
      const undo = el.querySelector('[data-act=undo]');
      if (undo) undo.addEventListener('click', () => undoCommit(c, undo));
      box.appendChild(el);
    });
  } catch (e) {
    box.innerHTML = '<p class="muted">Não foi possível carregar o histórico agora. Tente de novo em alguns minutos.</p>';
  }
}

async function toggleDiff(c, el, btn) {
  const box = el.querySelector('.h-diff');
  if (!box.hidden) { box.hidden = true; btn.textContent = 'Ver alterações'; return; }
  box.hidden = false;
  btn.textContent = 'Ocultar';
  if (box.dataset.loaded) return;
  box.innerHTML = '<p class="muted small">Carregando…</p>';
  try {
    const { lines } = await commitChanges(c);
    box.dataset.loaded = '1';
    box.innerHTML = lines.length
      ? '<ul>' + lines.map((l) =>
        '<li><span>' + esc(l.label) + '</span><span>' +
        (l.before ? '<span class="old">' + esc(l.before) + '</span> → ' : '') +
        '<strong>' + esc(l.after) + '</strong></span></li>').join('') + '</ul>'
      : '<p class="muted small">Nenhuma mudança de preço nesta alteração.</p>';
  } catch (e) {
    box.innerHTML = '<p class="muted small">Não foi possível carregar os detalhes.</p>';
  }
}

async function undoCommit(c, btn) {
  const msg = (c.commit.message || '').split('\n')[0];
  if (!confirm('Desfazer a alteração mais recente?\n\n"' + msg + '"\n\nOs preços voltam a ser como estavam antes dela.')) return;
  btn.disabled = true;
  btn.textContent = 'Desfazendo…';
  try {
    const { paths, parent } = await commitChanges(c);
    if (!parent || !paths.length) throw new Error('nada para desfazer');
    for (const p of paths) {
      const before = await fileAt(p, parent);
      const current = await readFile(p);
      if (!before || !current) continue;
      const data = before.data;
      data.atualizado_por = displayName();
      data.atualizado_em = new Date().toISOString();
      await writeFile(p, data, current.sha, 'Desfazer "' + msg + '" por ' + displayName());
    }
    toast('Alteração desfeita. O site atualiza em cerca de 2 minutos.');
    loadHistory(true);
    loadStatus();
  } catch (e) {
    toast('Não foi possível desfazer (' + e.message + ').', true);
    btn.disabled = false;
    btn.textContent = 'Desfazer';
  }
}

/* ── Inicialização ────────────────────────── */
// Com DNS antigo em cache o navegador cai no GitHub Pages, que não tem o serviço de login
fetch('/.netlify/identity/settings', { cache: 'no-store' })
  .then((r) => { if (!r.ok) throw new Error(r.status); })
  .catch(() => { $('#dns-warning').hidden = false; });

renderChips();
$('#btn-login').addEventListener('click', () => netlifyIdentity.open('login'));
$('#btn-logout').addEventListener('click', () => netlifyIdentity.logout());
$('#name-card').addEventListener('submit', saveName);
$('#user-email').addEventListener('click', () => {
  location.hash = '#inicio';
  $('#name-input').value = fullName();
  $('#name-card').hidden = false;
  $('#name-input').focus();
});
$('#btn-preview').addEventListener('click', onPreview);
$('#btn-apply').addEventListener('click', onApply);
$('#sel-all').addEventListener('click', () => { document.querySelectorAll('#cat-chips input').forEach((i) => { i.checked = true; }); invalidatePlan(); });
$('#sel-none').addEventListener('click', () => { document.querySelectorAll('#cat-chips input').forEach((i) => { i.checked = false; }); invalidatePlan(); });
['#cat-chips', '#pct', '#round', '#inc-det'].forEach((s) => $(s).addEventListener('change', invalidatePlan));
$('#pct').addEventListener('input', invalidatePlan);
window.addEventListener('hashchange', route);

if (!window.netlifyIdentity) {
  $('#login-screen').hidden = false;
  $('#btn-login').disabled = true;
  toast('Não foi possível carregar o login. Verifique a internet e recarregue a página.', true);
} else {
  netlifyIdentity.setLocale('pt');
  const hideBadge = () => { netlifyIdentity.store.modal.logo = false; };
  netlifyIdentity.on('init', (u) => { hideBadge(); setUser(u); });
  netlifyIdentity.on('open', hideBadge);
  netlifyIdentity.on('login', (u) => { setUser(u); netlifyIdentity.close(); });
  netlifyIdentity.on('logout', () => setUser(null));
}
