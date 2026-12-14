import { readFileSync, readdirSync, writeFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { categories, extras, levels, nutrients, units } from '../assets/js/config.mjs';
import { slugPattern, summary } from '../assets/js/model.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const dir = join(root, 'data/recipes');
const index = join(root, 'data/recipes-index.json');
const nonempty = s => typeof s === 'string' && s.trim().length > 0;
const record = v => typeof v === 'object' && v !== null && !Array.isArray(v);
const positive = n => Number.isFinite(n) && n > 0;
const validMinutes = n => Number.isInteger(n) && n >= 0;
const identifier = s => nonempty(s) && slugPattern.test(s);

export function validate(r, filename) {
  function check(condition, message) {
    if (!condition) throw new Error(filename + ' · ' + message);
  }
  function photo(name) {
    if (!name) return;
    check(typeof name === 'string' && /^[a-z0-9][a-z0-9._-]*\.(webp|jpe?g|avif|png)$/i.test(name),
      'Se esperaba un nombre local de imagen válido');
    const file = statSync(join(root, 'assets/images/recipes', name), { throwIfNoEntry: false });
    check(file?.isFile() && file.size, 'Imagen ausente o vacía: ' + name);
  }
  function list(values, key) {
    check(Array.isArray(values) && values.every(nonempty), key + ' debe ser una lista de textos');
  }

  check(record(r) && identifier(r.id) && identifier(r.slug), 'Identificador o slug no válido');
  check(filename === r.slug + '.json', 'El nombre del archivo debe coincidir con el slug');
  check(r.id !== 'id-unico' && r.slug !== 'nombre-del-plato', 'Sustituye los datos de la plantilla');
  check(nonempty(r.nombre) && nonempty(r.descripcion), 'Falta nombre o descripción');
  list(r.categorias, 'categorias');
  check(r.categorias.length && r.categorias.every(c => categories.includes(c)) &&
    new Set(r.categorias).size === r.categorias.length, 'Categorías vacías, repetidas o desconocidas');
  check(validMinutes(r.preparacion) && validMinutes(r.coccion), 'Tiempos no válidos');
  if (r.total != null) check(validMinutes(r.total), 'Tiempo total no válido');
  for (const key of ['preparacion', 'coccion', 'total']) {
    const max = r[key + 'Max'];
    if (max != null) check(validMinutes(max) && max > r[key], 'Intervalo no válido en ' + key);
  }
  for (const key of ['remojo', 'notaTiempo', 'notaNutricion']) {
    check(r[key] == null || nonempty(r[key]), 'Texto no válido en ' + key);
  }
  check(levels.includes(r.dificultad), 'Dificultad desconocida');
  check(r.comensales === 1, 'Las cantidades deben ser para una persona');
  check(/^\d{4}-\d\d-\d\d$/.test(r.fecha) && Number.isFinite(Date.parse(r.fecha)) &&
    new Date(r.fecha).toISOString().slice(0, 10) === r.fecha, 'Fecha no válida');
  photo(r.imagen);
  list(r.etiquetas, 'etiquetas');
  for (const key of Object.keys(extras)) if (r[key] != null) list(r[key], key);

  check(Array.isArray(r.ingredientes) && r.ingredientes.length, 'Faltan ingredientes');
  const ids = new Set();
  for (const group of r.ingredientes) {
    check(record(group) && Array.isArray(group.items) && group.items.length, 'Grupo sin ingredientes');
    check(group.grupo == null || typeof group.grupo === 'string', 'Nombre de grupo no válido');
    for (const item of group.items) {
      check(record(item) && identifier(item.id) && !ids.has(item.id) && nonempty(item.nombre),
        'Ingrediente sin nombre, con id incorrecto o duplicado');
      ids.add(item.id);
      check(Object.hasOwn(units, item.unidad), 'Unidad desconocida en ' + item.id);
      check(item.fijo == null || typeof item.fijo === 'boolean', 'fijo debe ser booleano');
      check(item.nota == null || nonempty(item.nota), 'Nota no válida en ' + item.id);
      if (item.porComensales != null) {
        check(record(item.porComensales) && Object.entries(item.porComensales).every(([n, text]) =>
          /^[1-4]$/.test(n) && nonempty(text)), 'Notas por comensales no válidas en ' + item.id);
      }
      const overrides = item.excepciones ?? {};
      check(record(overrides) && Object.entries(overrides).every(([n, v]) =>
        /^[1-4]$/.test(n) && positive(v)), 'Excepciones incorrectas en ' + item.id);
      if (item.cantidadMax != null) {
        check(positive(item.cantidadMax) && positive(item.cantidad) && item.cantidadMax > item.cantidad &&
          !Object.keys(overrides).length, 'Intervalo de cantidad incorrecto en ' + item.id);
      }
      check(item.unidad === 'al gusto' ? item.cantidad == null && !Object.keys(overrides).length :
        positive(item.cantidad), 'Cantidad incorrecta en ' + item.id);
    }
  }
  check(Array.isArray(r.pasos) && r.pasos.length, 'Faltan pasos');
  for (const [i, step] of r.pasos.entries()) {
    check(record(step) && nonempty(step.texto), 'Paso sin instrucciones');
    check(step.titulo == null || typeof step.titulo === 'string', 'Título de paso no válido');
    check(step.tiempo == null || (nonempty(step.tiempo) && step.minutos == null), 'Tiempo de paso no válido');
    check(step.minutos == null || validMinutes(step.minutos), 'Minutos de paso no válidos');
    check(step.temperatura == null || Number.isFinite(step.temperatura), 'Temperatura no válida');
    const text = step.texto.replace(/\{([^{}]+)\}/g, (_, id) => {
      check(ids.has(id), 'Ingrediente desconocido en el paso ' + (i + 1) + ': ' + id);
      return '';
    });
    check(!/[{}]/.test(text), 'Referencia incompleta en el paso ' + (i + 1));
    photo(step.imagen);
  }
  check(record(r.nutricion), 'Falta el objeto nutricion');
  for (const [key, value] of Object.entries(r.nutricion)) {
    check(Object.hasOwn(nutrients, key) && (value === null || (Number.isFinite(value) && value >= 0)),
      'Nutriente o valor no válido: ' + key);
  }
}

function build() {
  const ids = new Set();
  const recipes = readdirSync(dir).filter(name => name.endsWith('.json')).sort().map(filename => {
    const r = JSON.parse(readFileSync(join(dir, filename), 'utf8'));
    validate(r, filename);
    if (ids.has(r.id)) throw new Error('Id de receta duplicado: ' + r.id);
    ids.add(r.id);
    return summary(r);
  }).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const output = JSON.stringify(recipes, null, 2) + '\n';
  if (process.argv.includes('--check')) {
    if (readFileSync(index, 'utf8') !== output) throw new Error('Ejecuta node scripts/index.mjs para actualizar el índice');
  } else {
    writeFileSync(index, output);
  }
  console.log('Recetas validadas: ' + recipes.length);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) build();
