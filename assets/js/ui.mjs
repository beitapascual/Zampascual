import { site } from './config.mjs';

export const $ = selector => document.querySelector(selector);
export const escape = value => String(value).replace(/[&<>"']/g, char =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);

const paths = {
  book: 'M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15',
  heart: 'M12 21 3.8 13C-2 6.8 6.1-.4 12 6.1 17.9-.4 26 6.8 20.2 13Z',
  grid: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  soup: 'M2 11h20q-1 7-7 9H9q-6-2-7-9ZM8 20v1h8v-1M7 8c2-2-2-3 0-5m5 5c2-2-2-3 0-6m5 6c2-2-2-3 0-5',
  dish: 'M2 19h20M3 16a9 9 0 0 1 18 0ZM12 7V4m-1 0h2M7 13q.5-2 3-3',
  cake: 'M3 20h18v-9L9 6l-6 5Zm0-9h18M3 15q2-2 4 0t4 0 4 0 4 0l2 1M9 6V3m-1 0h2',
  sandwich: 'm3 13 9-9 9 9zM3 13q-2 2 1 3h16q3-1 1-3M4 16q-2 0-1 3t3 1h13q3 0 2-4M11 9h.1m3 1h.1',
  coffee: 'M3 9h14v4q0 6-7 6t-7-6zM17 10h2q5 1 1 5l-4 1M2 21h17M7 6c2-2-2-2 0-4m5 4c2-2-2-2 0-4',
  clock: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0M12 6v6l4 2',
  level: 'M3 21v-6h4v6zM10 21V9h4v12zM17 21V3h4v18z',
  people: 'M15 21v-2a6 6 0 0 0-12 0v2M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0M16 4q6 3 0 7m1 3q5 1 4 7',
  share: 'M12 15V2m-5 5 5-5 5 5M6 10H3v11h18V10h-3',
};

export function icon(name) {
  return `<svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
}

export function layout(section) {
  document.title = site.title;
  const active = name => section === name ? 'aria-current="page"' : '';
  $('#header').innerHTML = `<a class="skip" href="#contenido">Saltar al contenido</a>
    <div class="wrap bar">
      <a class="brand" href="./index.html"><img src="./assets/images/olla.svg" alt="">${escape(site.brand)}</a>
      <nav aria-label="Principal">
        <a href="./index.html" ${active('home')}>${icon('book')}Recetario</a>
        <a href="./index.html?vista=favoritas" ${active('favorites')}>${icon('heart')}Favoritas</a>
      </nav>
    </div>`;
  $('#footer').innerHTML = `<span>Hecho con ${icon('heart')} en familia</span>`;
}

export function photo(filename, alt, lazy = true) {
  const path = filename ? './assets/images/recipes/' + filename : site.placeholder;
  return `<img src="${escape(path)}" alt="${filename ? escape(alt) : ''}" class="${filename ? '' : 'placeholder'}" ${lazy ? 'loading="lazy"' : ''}>`;
}

document.addEventListener('error', event => {
  const img = event.target;
  if (!(img instanceof HTMLImageElement)) return;
  if (img.getAttribute('src') === site.placeholder) {
    img.hidden = true;
    return;
  }
  img.className = 'placeholder';
  img.alt = '';
  img.src = site.placeholder;
}, true);

export function notice(title, message, action = '') {
  return `<div class="notice"><img src="${site.placeholder}" alt="">
    <h3>${escape(title)}</h3><p>${escape(message)}</p>${action}</div>`;
}

export function loadError(container, title) {
  container.innerHTML = notice(title, 'Comprueba tu conexión e inténtalo de nuevo.',
    '<button class="pill primary" id="retry">Volver a intentar</button>');
  $('#retry').onclick = () => location.reload();
}

const key = 'zampascual.favoritas';
export function favorites() {
  try {
    const ids = JSON.parse(localStorage.getItem(key));
    return new Set(Array.isArray(ids) ? ids : []);
  } catch {
    return new Set();
  }
}

export function favoriteButton(recipe, saved) {
  const label = (saved ? 'Quitar de favoritas' : 'Añadir a favoritas') + ' · ' + recipe.nombre;
  return `<button type="button" class="favorite" data-id="${escape(recipe.id)}" aria-pressed="${saved}"
    aria-label="${escape(label)}" title="${escape(label)}">${icon('heart')}</button>`;
}

export function toggleFavorite(button, recipe) {
  const ids = favorites();
  if (ids.has(recipe.id)) ids.delete(recipe.id);
  else ids.add(recipe.id);
  try {
    localStorage.setItem(key, JSON.stringify([...ids]));
  } catch {
    alert('Para guardar favoritas, permite el almacenamiento en este navegador.');
    return false;
  }
  const parent = button.parentElement;
  button.outerHTML = favoriteButton(recipe, ids.has(recipe.id));
  parent.querySelector('.favorite').focus({ preventScroll: true });
  return true;
}
