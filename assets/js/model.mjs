import { units } from './config.mjs';

export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

async function readJSON(path) {
  const response = await fetch(path, { cache: 'no-cache' });
  if (!response.ok) throw new Error(String(response.status));
  return response.json();
}

export async function loadIndex() {
  const index = await readJSON('./data/recipes-index.json');
  if (!Array.isArray(index)) throw new Error('Índice no válido');
  return index;
}

export async function loadRecipe(slug) {
  if (!slugPattern.test(slug)) return null;
  const recipe = await readJSON('./data/recipes/' + slug + '.json');
  if (recipe.slug !== slug) throw new Error('Receta incorrecta');
  return recipe;
}

export function summary(recipe) {
  const { id, slug, nombre, categorias, imagen, preparacion, coccion, total, totalMax, dificultad, etiquetas, fecha } = recipe;
  const ingredientes = recipe.ingredientes.flatMap(group => group.items.map(item => item.nombre));
  return { id, slug, nombre, categorias, imagen, preparacion, coccion, total, totalMax, remojo: recipe.remojo, dificultad, etiquetas, fecha, ingredientes };
}

const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function matches(recipe, category, query) {
  if (category && !recipe.categorias.includes(category)) return false;
  const words = normalize([recipe.nombre, ...recipe.ingredientes, ...recipe.etiquetas].join(' '));
  return normalize(query.trim()).split(/\s+/).every(term => words.includes(term));
}

export function totalDuration(recipe) {
  return duration(recipe.total ?? recipe.preparacion + recipe.coccion, recipe.totalMax);
}

export function duration(minutes, max) {
  if (max > minutes) return minutes + '–' + max + ' min';
  if (minutes < 60) return minutes + ' min';
  return Math.floor(minutes / 60) + ' h' + (minutes % 60 ? ' ' + minutes % 60 + ' min' : '');
}

const decimal = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 3 });
export function quantity(item, people) {
  if (item.unidad === 'al gusto') return 'al gusto';
  const factor = item.fijo ? 1 : people;
  const value = item.excepciones?.[people] ?? item.cantidad * factor;
  if (item.cantidadMax != null) {
    return decimal.format(value) + '–' + decimal.format(item.cantidadMax * factor) + ' ' + units[item.unidad];
  }
  const fraction = { 125: '⅛', 250: '¼', 333: '⅓', 375: '⅜', 500: '½', 667: '⅔', 750: '¾' }[Math.round((value % 1) * 1000)];
  const countable = item.unidad !== units[item.unidad];
  const amount = countable && fraction
    ? (value >= 1 ? Math.floor(value) + ' ' : '') + fraction
    : decimal.format(value);
  return amount + ' ' + (value <= 1 ? item.unidad : units[item.unidad]);
}

export function instructions(text, items, people) {
  return text.replace(/\{([^{}]+)\}/g, (_, id) => quantity(items.get(id), people));
}
