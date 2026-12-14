import { categories, site } from './config.mjs';
import { totalDuration, loadIndex, matches } from './model.mjs';
import { $, escape, layout, icon, photo, notice, loadError, favorites, favoriteButton, toggleFavorite } from './ui.mjs';

const params = new URLSearchParams(location.search);
const savedOnly = params.get('vista') === 'favoritas';
layout(savedOnly ? 'favorites' : 'home');
const split = site.title.lastIndexOf(' ');
$('#title').innerHTML = split < 0 ? escape(site.title) :
  `${escape(site.title.slice(0, split))} <span>${escape(site.title.slice(split + 1))}</span>`;
$('#subtitle').textContent = site.subtitle;
if (savedOnly) {
  $('#heading').textContent = 'Mis favoritas';
  document.title = 'Favoritas · ' + site.title;
}

const search = $('#search');
if (matchMedia('(max-width: 410px)').matches) search.placeholder = 'Buscar en el recetario…';
const results = $('#results');
const filters = $('#filters');
const labels = ['Todas las recetas', ...categories];
const icons = ['grid', 'soup', 'dish', 'cake', 'sandwich', 'coffee'];
let category = categories.includes(params.get('categoria')) ? params.get('categoria') : '';
search.value = params.get('q') || '';
filters.innerHTML = labels.map((label, index) =>
  `<button type="button" class="pill" data-category="${index ? label : ''}">${icon(icons[index])}${label}</button>`).join('');

function card(recipe, saved) {
  const link = './recipe.html?slug=' + recipe.slug;
  return `<article class="card">
    <a href="${escape(link)}"><div class="cover">${photo(recipe.imagen, '')}</div>
      <div class="card-info">
        <p class="categories">${escape(recipe.categorias.join(' · '))}</p>
        <h3>${escape(recipe.nombre)}</h3>
        <p class="meta">${icon('clock')}${totalDuration(recipe)}
          ${icon('level')}${escape(recipe.dificultad)}</p>
        ${recipe.remojo ? `<small>Más ${escape(recipe.remojo)} de remojo previo</small>` : ''}
      </div>
    </a>${favoriteButton(recipe, saved)}
  </article>`;
}

let recipes;
function render() {
  for (const button of filters.children) {
    button.setAttribute('aria-pressed', button.dataset.category === category);
  }
  if (!recipes) return;
  const ids = favorites();
  const available = savedOnly ? recipes.filter(r => ids.has(r.id)) : recipes;
  const visible = available.filter(r => matches(r, category, search.value));
  $('#counter').textContent = visible.length === 1 ? '1 receta' : visible.length + ' recetas';
  if (visible.length) {
    results.innerHTML = `<div class="grid">${visible.map(r => card(r, ids.has(r.id))).join('')}</div>`;
  } else if (search.value.trim() || category) {
    results.innerHTML = notice('No hay recetas que coincidan', 'Prueba con otra búsqueda o cambia de categoría.',
      '<button class="pill primary" id="clear">Limpiar filtros</button>');
    $('#clear').onclick = () => {
      search.value = category = '';
      update();
      search.focus();
    };
  } else if (savedOnly) {
    results.innerHTML = notice('Aún no tienes favoritas', 'Pulsa el corazón de una receta para guardarla en este navegador.',
      '<a class="pill primary" href="./index.html">Ver el recetario</a>');
  } else {
    results.innerHTML = notice('Aún no hay recetas', 'Pronto encontrarás aquí las primeras recetas de la familia.');
  }
}

function update() {
  for (const [key, value] of [['q', search.value], ['categoria', category]]) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  history.replaceState(null, '', location.pathname + (params.size ? '?' + params : ''));
  render();
}

search.oninput = update;
filters.onclick = event => {
  const button = event.target.closest('button');
  if (!button) return;
  category = button.dataset.category;
  update();
};
results.onclick = event => {
  const button = event.target.closest('.favorite');
  if (!button) return;
  if (toggleFavorite(button, recipes.find(r => r.id === button.dataset.id)) && savedOnly) {
    render();
    ($('.favorite') || search).focus();
  }
};
window.addEventListener('pageshow', event => { if (event.persisted) render(); });
window.addEventListener('storage', render);
render();
results.setAttribute('aria-busy', 'true');
try {
  recipes = await loadIndex();
  render();
} catch {
  recipes = null;
  loadError(results, 'No se ha podido cargar el recetario');
} finally {
  results.setAttribute('aria-busy', 'false');
}
