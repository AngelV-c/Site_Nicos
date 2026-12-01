/* Personalizações do editor Decap CMS do Nico's */

// Quem salvou e quando: preenchido a partir do login, sem digitação manual
CMS.registerEventListener({
  name: 'preSave',
  handler: ({ entry, author }) => {
    const who = (author && (author.name || author.login)) || '';
    return entry.get('data')
      .set('atualizado_por', who)
      .set('atualizado_em', new Date().toISOString());
  },
});

CMS.registerPreviewStyle('/admin/cms/preview.css');

const CATEGORIAS = {
  especiais: 'Especiais', petiscos: 'Petiscos', camaroes: 'Camarões', peixes: 'Peixes',
  carnes: 'Carnes', frango: 'Frango', massas: 'Massas', vegetariano: 'Vegetariano',
  saladas: 'Saladas', lanches: 'Lanches', kids: 'Kids', sobremesas: 'Sobremesas',
  bebidas: 'Bebidas', porcoes: 'Porções',
};

const PizzasPreview = createClass({
  render() {
    const d = this.props.entry.get('data');
    const col = (titulo, k) => h('div', { className: 'col' },
      h('h3', {}, titulo),
      [['pm', 'PM · 30cm'], ['pg', 'PG · 35cm'], ['pgg', 'PGG · 40cm']].map(([s, t]) =>
        h('div', { className: 'row', key: s },
          h('span', {}, t),
          h('strong', {}, 'R$ ' + (d.get(k + '_' + s) ?? '')))));
    return h('div', { className: 'preview' },
      h('p', { className: 'eyebrow' }, 'Prévia no site'),
      h('h2', {}, 'Pizzas'),
      h('div', { className: 'pizza-grid' },
        col('Tradicional', 'trad'), col('Especial', 'esp'), col('Doce', 'doce')));
  },
});

const SalaoPreview = createClass({
  render() {
    const d = this.props.entry.get('data');
    return h('div', { className: 'preview' },
      h('p', { className: 'eyebrow' }, 'Prévia no site'),
      h('h2', {}, 'Salão'),
      Object.keys(CATEGORIAS).map(cat => {
        const items = d.get(cat);
        if (!items || !items.size) return null;
        return h('section', { key: cat },
          h('h3', {}, CATEGORIAS[cat]),
          items.map((it, i) => h('div', { className: 'item', key: i },
            h('div', { className: 'row' },
              h('span', {}, it.get('nome')),
              h('strong', {}, it.get('preco'))),
            it.get('detalhes_pt') ? h('p', { className: 'det' }, it.get('detalhes_pt')) : null)));
      }));
  },
});

CMS.registerPreviewTemplate('pizzas', PizzasPreview);
CMS.registerPreviewTemplate('salao', SalaoPreview);
