import { site, nutrients, extras } from './config.mjs';
import { duration, totalDuration, loadRecipe, instructions, quantity } from './model.mjs';
import { $, escape, layout, icon, photo, notice, loadError, favorites, favoriteButton, toggleFavorite } from './ui.mjs';

layout('recipe');
// Recupera el catálogo filtrado solo al llegar desde esta misma página de inicio.
if (document.referrer) {
  const previous = new URL(document.referrer);
  if ([new URL('./', location.href), new URL('./index.html', location.href)].some(home =>
    home.origin === previous.origin && home.pathname === previous.pathname)) {
    $('.back').href = previous.href;
    if (previous.searchParams.get('vista') === 'favoritas') $('.back').textContent = '← Volver a favoritas';
  }
}
const article = $('#recipe');
const slug = new URLSearchParams(location.search).get('slug') || '';
const number = new Intl.NumberFormat('es-ES');

function presentation(r) {
  const details = [
    ['Preparación', duration(r.preparacion, r.preparacionMax)], ['Cocción', duration(r.coccion, r.coccionMax)],
    [r.remojo ? 'Total sin remojo' : 'Total', totalDuration(r)], ['Dificultad', r.dificultad],
  ];
  return `<div class="presentation">
    <div class="cover">${photo(r.imagen, r.nombre, false)}</div>
    <div>
      <p class="categories">${escape(r.categorias.join(' · '))}</p>
      <h1>${escape(r.nombre)}</h1>
      <p class="description">${escape(r.descripcion)}</p>
      <dl class="facts">${details.map(([label, value]) =>
        `<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl>
      ${r.remojo ? `<p class="soak">Remojo previo de ${escape(r.remojo)}</p>` : ''}
      ${r.notaTiempo ? `<p class="timing">${escape(r.notaTiempo)}</p>` : ''}
      <div class="actions">
        <button class="pill" id="share">${icon('share')}Copiar enlace</button>
        ${favoriteButton(r, favorites().has(r.id))}
        <span id="feedback" role="status"></span>
      </div>
    </div>
  </div>`;
}

function ingredients(groups) {
  return `<section class="ingredients">
    <fieldset>
      <legend>${icon('people')} Comensales</legend>
      <div class="options">${[1, 2, 3, 4].map(n => `
        <label><input type="radio" name="people" value="${n}" ${n === 2 ? 'checked' : ''}
          aria-label="${n} ${n === 1 ? 'persona' : 'personas'}"><span>${n}</span></label>`).join('')}</div>
    </fieldset>
    <h2>Ingredientes</h2>
    ${groups.map(group => `
      ${group.grupo ? `<h3>${escape(group.grupo)}</h3>` : ''}
      <ul>${group.items.map(item => `<li><label class="item"><input type="checkbox">
        <span>${escape(item.nombre)}</span><strong data-quantity="${escape(item.id)}"></strong>
      </label>
      ${item.nota || item.porComensales ? `<p class="ingredient-note" data-note="${escape(item.id)}" aria-live="polite"></p>` : ''}
      </li>`).join('')}</ul>`).join('')}
  </section>`;
}

function preparation(steps) {
  return `<section class="steps"><h2>Preparación</h2><ol>${steps.map((step, index) => {
    const meta = [step.minutos != null ? duration(step.minutos) : '',
      step.temperatura != null ? step.temperatura + ' °C' : ''].filter(Boolean);
    return `<li><label>
      <span class="index">${index + 1}</span>
      <span class="instruction">
        ${step.titulo ? `<strong>${escape(step.titulo)}</strong>` : ''}
        ${step.tiempo ? `<small class="step-time">${escape(step.tiempo)}</small>` : ''}
        <span data-step="${index}"></span>
        ${meta.length ? `<small>${escape(meta.join(' · '))}</small>` : ''}
        ${step.imagen ? photo(step.imagen, step.titulo || 'Paso ' + (index + 1)) : ''}
      </span>
      <input type="checkbox" aria-label="Paso ${index + 1} completado">
    </label></li>`;
  }).join('')}</ol></section>`;
}

function nutrition(values, note) {
  const fields = Object.keys(nutrients).filter(key => values?.[key] != null);
  if (!fields.length) return '';
  return `<section class="nutrition">
    <h2>Información nutricional</h2>
    <p>Valores estimados por persona</p>
    <dl>${fields.map(key => {
      const main = Object.keys(nutrients).indexOf(key) < 4;
      return `<div class="${main ? 'highlight' : ''}"><dt>${nutrients[key]}</dt>
        <dd>${number.format(values[key])} ${key === 'energia' ? 'kcal' : 'g'}</dd></div>`;
    }).join('')}</dl>
    <p>${escape(note || 'Los valores son aproximados y pueden variar según los ingredientes utilizados y el método de preparación.')}</p>
  </section>`;
}

function additional(recipe) {
  return Object.entries(extras).filter(([key]) => recipe[key]?.length).map(([key, title]) =>
    `<section class="extra"><h2>${title}</h2><ul data-extra="${key}">${recipe[key].map(text =>
      `<li>${escape(text)}</li>`).join('')}</ul></section>`).join('');
}

function render(recipe) {
  document.title = recipe.nombre + ' · ' + site.title;
  article.innerHTML = presentation(recipe) +
    `<div class="method">${ingredients(recipe.ingredientes)}${preparation(recipe.pasos)}</div>` +
    nutrition(recipe.nutricion, recipe.notaNutricion) + additional(recipe);
  const items = new Map(recipe.ingredientes.flatMap(group => group.items.map(item => [item.id, item])));
  function scale() {
    const people = Number($('input[name="people"]:checked').value);
    for (const el of article.querySelectorAll('[data-quantity]')) {
      el.textContent = quantity(items.get(el.dataset.quantity), people);
    }
    for (const el of article.querySelectorAll('[data-note]')) {
      const item = items.get(el.dataset.note);
      el.textContent = [item.porComensales?.[people], item.nota].filter(Boolean).join(' ');
    }
    for (const el of article.querySelectorAll('[data-step]')) {
      el.textContent = instructions(recipe.pasos[el.dataset.step].texto, items, people);
    }
  }
  $('fieldset').onchange = scale;
  scale();
  article.onclick = event => {
    const button = event.target.closest('.favorite');
    if (button) toggleFavorite(button, recipe);
  };
  $('#share').onclick = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      $('#feedback').textContent = 'Enlace copiado';
    } catch {
      window.prompt('Copia este enlace para compartir la receta', location.href);
    }
  };
}

try {
  const recipe = await loadRecipe(slug);
  if (recipe) render(recipe);
  else article.innerHTML = notice('Receta no encontrada', 'Busca otra receta en el recetario.');
} catch (error) {
  if (error.message === '404') {
    article.innerHTML = notice('Receta no encontrada', 'Es posible que el enlace haya cambiado.');
  } else {
    loadError(article, 'No se ha podido cargar la receta');
  }
} finally {
  article.setAttribute('aria-busy', 'false');
}
