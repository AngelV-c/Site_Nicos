/**
 * main.js — Nico's Restaurante & Pizzaria
 *
 * Funções do site:
 *   1. Navbar — efeito de scroll
 *   2. Nav mobile — abrir / fechar
 *   3. Cardápio — filtro por categoria
 *   4. Idioma — troca PT / EN / ES
 *   5. Formulário de contato
 *
 * Depende de: translations.js (carregado antes deste arquivo no HTML)
 */


/* ─────────────────────────────────────────
   1. NAVBAR — efeito ao rolar a página
───────────────────────────────────────── */
const navbar = document.getElementById('navbar');

window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 60);
});


/* ─────────────────────────────────────────
   2. NAV MOBILE — abrir / fechar
───────────────────────────────────────── */
const mobileNav = document.getElementById('mobileNav');

function openMobileNav() {
  mobileNav.classList.add('open');
  document.body.style.overflow = 'hidden'; // trava o scroll da página
}

function closeMobileNav() {
  mobileNav.classList.remove('open');
  document.body.style.overflow = '';
}

// Fecha ao pressionar Esc
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeMobileNav();
});


/* ─────────────────────────────────────────
   3. CARDÁPIO — filtro por categoria
───────────────────────────────────────── */

/**
 * Filtra os cards do cardápio pela categoria clicada.
 * @param {string} category - valor do data-category do card
 *                            ou 'todos' para mostrar todos
 * @param {Event}  event    - evento do clique (para atualizar a aba ativa)
 */
function filterMenu(category, event, gridId) {
  const grid = document.getElementById(gridId || 'menuGrid');
  if (!grid) return;

  const bloco = grid.closest('.menu-bloco');

  // Update tab active state
  const tabContainer = event && event.currentTarget
    ? event.currentTarget.closest('.menu-tabs')
    : bloco ? bloco.querySelector('.menu-tabs') : null;
  if (tabContainer) {
    tabContainer.querySelectorAll('.menu-tab').forEach(tab => tab.classList.remove('active'));
    if (event && event.currentTarget) event.currentTarget.classList.add('active');
  }

  // Sync select
  if (bloco) {
    const sel = bloco.querySelector('.menu-select');
    if (sel) sel.value = category;
  }

  // Filter cards
  grid.querySelectorAll('.menu-card').forEach(card => {
    card.style.display = (category === 'todos' || card.dataset.category === category) ? '' : 'none';
  });
}

function filterMenuSelect(sel, gridId) {
  const category = sel.value;
  const grid = document.getElementById(gridId);
  if (!grid) return;

  const bloco = grid.closest('.menu-bloco');

  // Update tab active state
  if (bloco) {
    bloco.querySelectorAll('.menu-tab').forEach(tab => {
      const match = tab.getAttribute('onclick').match(/'([^']+)'/);
      tab.classList.toggle('active', match && match[1] === category);
    });
  }

  // Filter cards
  grid.querySelectorAll('.menu-card').forEach(card => {
    card.style.display = (category === 'todos' || card.dataset.category === category) ? '' : 'none';
  });
}


/* ─────────────────────────────────────────
   4. IDIOMA — troca PT / EN / ES
   Depende do objeto `translations` definido
   em js/translations.js
───────────────────────────────────────── */
let currentLang = 'pt';

/**
 * Troca o idioma da página.
 * @param {string} lang - 'pt' | 'en' | 'es'
 */
function setLang(lang) {
  if (!translations[lang]) {
    console.warn(`Idioma "${lang}" não encontrado em translations.js`);
    return;
  }

  currentLang = lang;

  // Atualiza o atributo lang do HTML (importante para acessibilidade e SEO)
  document.documentElement.lang = lang;

  // Atualiza todos os elementos com data-i18n
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key  = el.dataset.i18n;
    const text = translations[lang][key];
    if (text !== undefined) el.textContent = text;
  });

  // Atualiza o estado dos botões de idioma
  document.querySelectorAll('.lang-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });
}


/* ─────────────────────────────────────────
   5. FORMULÁRIO DE CONTATO
───────────────────────────────────────── */

/**
 * Processa o envio do formulário de contato.
 *
 * Para integrar com um serviço real, substitua o alert
 * por uma das opções abaixo:
 *
 * Opção A — Formspree (sem back-end):
 *   Altere o action do <form> para:
 *   <form action="https://formspree.io/f/SEU_ID" method="POST">
 *   e remova o onsubmit e este handler.
 *
 * Opção B — EmailJS:
 *   https://www.emailjs.com/docs/sdk/send/
 *   emailjs.send('service_id', 'template_id', formData);
 *
 * Opção C — WhatsApp direto:
 *   const msg = encodeURIComponent(`Nome: ${nome}\nMensagem: ${mensagem}`);
 *   window.open(`https://wa.me/55SEUNUMERO?text=${msg}`);
 *
 * @param {Event} e - evento de submit do formulário
 */
function handleSubmit(e) {
  e.preventDefault();

  const form    = e.target;
  const btn     = form.querySelector('[type="submit"]');
  const original = btn.textContent;

  // Feedback visual durante o envio
  btn.textContent = '…';
  btn.disabled    = true;

  // ── Substitua este bloco pela lógica de envio real ──
  setTimeout(() => {
    alert('Mensagem enviada! Em breve entraremos em contato.');
    form.reset();
    btn.textContent = original;
    btn.disabled    = false;
  }, 800);
  // ────────────────────────────────────────────────────
}


/* ─────────────────────────────────────────
   6. PREÇOS — carrega de data/prices.json
───────────────────────────────────────── */
async function loadPrices() {
  try {
    const res = await fetch('/data/prices.json?v=' + Date.now());
    if (!res.ok) return;
    const d = await res.json();

    const map = {
      'pizza-trad-pm':  d.trad_pm,  'pizza-trad-pg':  d.trad_pg,  'pizza-trad-pgg': d.trad_pgg,
      'pizza-esp-pm':   d.esp_pm,   'pizza-esp-pg':   d.esp_pg,   'pizza-esp-pgg':  d.esp_pgg,
      'pizza-doce-pm':  d.doce_pm,  'pizza-doce-pg':  d.doce_pg,  'pizza-doce-pgg': d.doce_pgg,
    };
    for (const [id, val] of Object.entries(map)) {
      const el = document.getElementById(id);
      if (el && val) el.textContent = 'R$ ' + val;
    }

    showLastUpdate('pizza-last-update', d.atualizado_em);
  } catch (e) {
    // mantém valores do HTML como fallback
  }
}

function showLastUpdate(elId, isoDate) {
  const el = document.getElementById(elId);
  if (!el || !isoDate) return;
  const date = new Date(isoDate);
  if (isNaN(date)) return;
  el.textContent = '* Preços atualizados em ' + date.toLocaleDateString('pt-BR') +
    '. Podem sofrer alterações sazonais, confirme no estabelecimento.';
}

async function loadCardapio() {
  try {
    const res = await fetch('/data/cardapio.json?v=' + Date.now());
    if (!res.ok) return;
    const d = await res.json();

    let i18nChanged = false;
    Object.values(d).forEach(items => {
      if (!Array.isArray(items)) return;
      items.forEach(item => {
        const card = document.querySelector('[data-price-id="' + item.id + '"]');
        if (!card) return;
        const name = card.querySelector('.menu-card-name');
        const price = card.querySelector('.menu-card-price');
        if (name && item.nome) name.textContent = item.nome;
        if (price && item.preco) price.textContent = item.preco;
        if (item.i18n && item.detalhes_pt) {
          translations.pt[item.i18n] = item.detalhes_pt;
          translations.en[item.i18n] = item.detalhes_en || item.detalhes_pt;
          translations.es[item.i18n] = item.detalhes_es || item.detalhes_pt;
          i18nChanged = true;
        }
      });
    });
    if (i18nChanged) setLang(currentLang);

    showLastUpdate('salao-last-update', d.atualizado_em);
  } catch (e) {
    // mantém valores do HTML como fallback
  }
}


/* ─────────────────────────────────────────
   INICIALIZAÇÃO
───────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  setLang('pt');
  loadPrices();
  loadCardapio();
});
