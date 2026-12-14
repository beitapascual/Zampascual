import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validate } from '../scripts/index.mjs';
import { categories, units } from '../assets/js/config.mjs';
import { matches, quantity, instructions, summary, duration, totalDuration } from '../assets/js/model.mjs';

function example() {
  const recipe = JSON.parse(readFileSync(new URL('../data/plantilla.json', import.meta.url)));
  return { ...recipe, id: 'muestra', slug: 'muestra', nombre: 'Prueba áéíóú', fecha: '2026-01-01',
    etiquetas: ['búsqueda'], categorias: ['Postre', 'Almuerzo'] };
}

test('Plantilla, categorías y búsqueda combinada sin tildes', () => {
  const r = example();
  validate(r, 'muestra.json');
  const card = summary(r);
  for (const c of categories) {
    assert.equal(matches(card, c, ''), r.categorias.includes(c));
  }
  assert.ok(matches(card, '', '  AEIOU busqueda ingrediente '));
  assert.ok(!matches(card, '', 'inexistente'));
  assert.equal(duration(90), '1 h 30 min');
});

test('Cantidades y referencias a ingredientes para 1, 2, 3 y 4 personas', () => {
  const item = { cantidad: 0.5, unidad: 'cucharada' };
  const people = [1, 2, 3, 4];
  assert.deepEqual(people.map(n => quantity(item, n)),
    ['½ cucharada', '1 cucharada', '1 ½ cucharadas', '2 cucharadas']);
  item.excepciones = { 3: 2, 4: 2.5 };
  item.fijo = true;
  const items = new Map([['prueba', item]]);
  assert.deepEqual(people.map(n => instructions('Usar {prueba}', items, n)),
    ['Usar ½ cucharada', 'Usar ½ cucharada', 'Usar 2 cucharadas', 'Usar 2 ½ cucharadas']);
  for (const [unidad, plural] of Object.entries(units)) {
    assert.equal(quantity({ cantidad: 1, unidad }, 4), unidad === 'al gusto' ? unidad : '4 ' + plural);
  }
  assert.equal(quantity({ cantidad: 0.125, unidad: 'kg' }, 3), '0,375 kg');
});

test('Se rechazan errores antes de generar el índice', () => {
  for (const changes of [{ slug: '../error' }, { comensales: 2 }, { categorias: ['Otra'] },
    { fecha: '2026-02-31' }, { pasos: [{ texto: '{no-existe}' }] }, { nutricion: { energia: -2 } },
    { ingredientes: [] }, { imagen: 'https://example.org/foto.jpg' }]) {
    assert.throws(() => validate({ ...example(), ...changes }, 'muestra.json'));
  }
});

test('Los intervalos de cantidades escalan y los tiempos se conservan en las tarjetas', () => {
  const item = { cantidad: 3, cantidadMax: 4, unidad: 'hoja' };
  const people = [1, 2, 3, 4];
  assert.deepEqual(people.map(n => quantity(item, n)),
    ['3–4 hojas', '6–8 hojas', '9–12 hojas', '12–16 hojas']);
  assert.deepEqual(people.map(n => quantity({ cantidad: 0.125, unidad: 'cucharadita' }, n)),
    ['⅛ cucharadita', '¼ cucharadita', '⅜ cucharadita', '½ cucharadita']);
  const recipe = { ...example(), preparacion: 10, preparacionMax: 15, coccion: 35, coccionMax: 45 };
  assert.equal(totalDuration(recipe), '45 min');
  Object.assign(recipe, { total: 45, totalMax: 55 });
  validate(recipe, 'muestra.json');
  assert.equal(totalDuration(summary(recipe)), '45–55 min');
  assert.throws(() => validate({ ...recipe, totalMax: 40 }, 'muestra.json'));
  recipe.ingredientes[0].items[0].cantidadMax = 0.5;
  assert.throws(() => validate(recipe, 'muestra.json'));
});

test('Remojo separado, intervalos fijos por persona y notas según comensales', () => {
  const r = { ...example(), remojo: '10–12 h', total: 70, totalMax: 90 };
  const water = r.ingredientes[0].items[0];
  Object.assign(water, { unidad: 'ml', cantidad: 250, cantidadMax: 300, fijo: true,
    porComensales: { 4: '1–1,2 litros de referencia' } });
  validate(r, 'muestra.json');
  assert.equal(summary(r).remojo, '10–12 h');
  assert.equal(totalDuration(summary(r)), '70–90 min');
  for (const n of [1, 2, 3, 4]) assert.equal(quantity(water, n), '250–300 ml');
  water.porComensales[5] = 'Fuera del selector';
  assert.throws(() => validate(r, 'muestra.json'));
});
