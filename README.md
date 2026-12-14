# El Recetario de los Zampascual

*De tal palo, tal plato.*

[Visitar la web](https://beitapascual.github.io/Zampascual/)

Libro familiar en español para consultar platos, ajustar cantidades de una a cuatro personas y marcar ingredientes y pasos. Todo se sirve como archivos estáticos desde GitHub Pages. Las favoritas se guardan por identificador en el navegador de cada visitante. Las marcas de cocina duran mientras la ficha está abierta.

## Probar la web

Desde la raíz del repositorio, con Python 3 y Node.js 20 o posterior:

```sh
node scripts/index.mjs --check
node --test
python3 -m http.server 3000 --bind 127.0.0.1
```

Abre [la portada local](http://127.0.0.1:3000/). Usa HTTP para que el navegador pueda leer los módulos y el JSON. No hace falta instalar paquetes. Las URLs de las fichas tienen la forma `recipe.html?slug=nombre-del-plato`.

## Añadir, actualizar o retirar una receta

1. Para añadirla, copia [la plantilla](data/plantilla.json) en `data/recipes/<slug>.json`. Sustituye los textos de ejemplo, tiempos, categorías y fecha por los datos confirmados. La plantilla queda fuera del catálogo y del despliegue.
2. Guarda las fotos en `assets/images/recipes/`. Conviene usar WebP con unos 1400 px de ancho, sin metadatos de ubicación. Si falta la foto, deja `imagen` en `null`. Se verá la ilustración del recetario.
3. Para modificar una receta, edita su archivo. Conserva el identificador para mantener las favoritas y el slug para mantener los enlaces. Para retirarla, elimina su JSON y solo las imágenes que no utilice otra receta.
4. Ejecuta `node scripts/index.mjs` después de cada cambio. Valida los archivos y genera `data/recipes-index.json` en orden de fecha descendente con datos para tarjetas y búsquedas. Si hay errores, corrígelos y vuelve a ejecutar el comando. No edites ese índice a mano.
5. Ejecuta las pruebas indicadas arriba. Comprueba tarjeta, foto, nombre, ingredientes, etiquetas, categorías y enlace directo. Revisa las cuatro raciones, las cantidades de los pasos, las casillas y la nutrición por persona en móvil y escritorio.
6. Guarda los cambios de datos, fotos e índice juntos en Git y publica según el apartado siguiente.

También puedes enviar la receta en lenguaje natural a Codex. [AGENTS.md](AGENTS.md) contiene las instrucciones permanentes.

## Publicar en GitHub Pages

En **Settings → Pages**, el origen de este repositorio es **Deploy from a branch**, rama `gh-pages`, carpeta `/ (root)`. El código y los datos editables viven en `main`. Tras confirmar los cambios con Git, ejecuta desde `main`:

```sh
git push origin main
bash scripts/publicar.sh
```

El script necesita Bash, Git y acceso de escritura. Comprueba que `main` está limpia y sincronizada, valida los datos y ejecuta las pruebas. Con un índice de Git temporal crea un commit sobre la última versión de `gh-pages` con los HTML, `.nojekyll`, los recursos, las recetas y su índice. No cambia la rama de trabajo y omite el envío si el contenido ya coincide. No edites `gh-pages` directamente. Una vez finalizado el despliegue de Pages, verifica la portada y el enlace directo de la receta en la URL pública. Si la colección está vacía, comprueba el contador y el mensaje de bienvenida.

## Campos de cada JSON

Usa texto plano en UTF-8. Las cantidades y los valores nutricionales son números JSON, con punto decimal. No deduzcas información que la familia no haya proporcionado.

| Campo | Contenido |
| --- | --- |
| `id`, `slug` | Identificadores únicos con letras minúsculas sin tildes, cifras y guiones entre palabras. El slug debe coincidir con el nombre del archivo sin `.json`. |
| `nombre`, `descripcion` | Título y presentación breve. |
| `categorias` | Una o varias entre Primer plato, Segundo plato, Postre, Almuerzo y Merienda. «Todas las recetas» es un filtro automático. |
| `imagen` | Nombre local con extensión WebP, JPG, JPEG, AVIF o PNG, sin ruta ni espacios. Admite `null`. |
| `preparacion`, `coccion` | Minutos enteros no negativos. Se suman si no se indica el total. Usa 0 solo si corresponde. |
| `preparacionMax`, `coccionMax` | Opcionales. Indican el extremo superior en minutos si el tiempo es un intervalo. |
| `total`, `totalMax` | Tiempo total explícito para tareas en paralelo o intervalos. Si se indica un máximo, incluye también el mínimo en `total`. |
| `remojo`, `notaTiempo`, `notaNutricion` | Textos opcionales. El remojo se muestra aparte, fuera del tiempo total. Las notas aclaran las fases del cocinado y el cálculo de las estimaciones. |
| `dificultad` | Fácil, Media o Difícil. |
| `comensales` | Siempre 1 para los datos de referencia. La vista empieza en 2. |
| `ingredientes` | Lista de grupos con uno o varios elementos. |
| `pasos` | Lista de instrucciones en orden cronológico. |
| `nutricion` | Objeto de valores por persona. Deja en `null` los datos desconocidos. |
| `etiquetas` | Lista de términos para el buscador. Puede estar vacía. |
| `fecha` | Fecha de incorporación en formato `AAAA-MM-DD`. |
| `utensilios`, `consejos`, `sustituciones`, `conservacion`, `variantes`, `alergenos`, `notas` | Listas opcionales de textos. Se ocultan si no contienen datos. |

### Grupos, ingredientes y cantidades

Cada grupo contiene un nombre opcional `grupo` y una lista `items`. Usa un solo grupo con nombre vacío para una lista sencilla.

| Campo de cada elemento | Contenido |
| --- | --- |
| `id` | Identificador único en toda la receta, con el mismo formato que el slug. |
| `nombre` | Ingrediente tal como debe aparecer en pantalla. |
| `cantidad` | Número positivo para una persona o `null` para «al gusto». |
| `cantidadMax` | Límite superior opcional de un intervalo. Ambos extremos se multiplican salvo si `fijo` es verdadero. No admite excepciones. |
| `unidad` | `g`, `kg`, `ml`, `l`, `unidad`, `cucharada`, `cucharadita`, `diente`, `pizca`, `hoja` o `al gusto`. |
| `nota`, `porComensales` | Aclaración opcional y mensajes específicos por número de comensales, por ejemplo `{"1":"Cuece un huevo y utiliza la mitad."}`. |
| `fijo` | Opcional. Con `true` mantiene la cantidad base. Por defecto se multiplica por el número de comensales. |
| `excepciones` | Objeto opcional con cantidades finales para comensales concretos. Por ejemplo, `{"3": 2, "4": 2.5}` prevalece sobre ambas reglas para tres y cuatro personas. |

«Al gusto» no escala ni admite excepciones. El sistema muestra fracciones comunes en unidades contables y hasta tres decimales en las demás.

### Pasos y nutrición

Cada paso requiere `texto`. Para indicar un intervalo o aclarar cuándo empieza la cuenta, usa `tiempo` como texto en lugar de `minutos`. Para insertar una cantidad con unidad dentro del texto, escribe el identificador entre llaves, por ejemplo `{ingrediente}`. Se recalcula junto con la lista. Son opcionales `titulo`, `minutos` enteros, `temperatura` numérica en °C e `imagen` con las mismas reglas que la foto principal.

En `nutricion`, `energia` se expresa en kcal. Se usan gramos para `proteinas`, `hidratos` (disponibles, sin fibra), `grasas`, `fibra`, `azucares`, `saturadas` y `sal`. Los cuatro primeros indicadores, incluida la energía, aparecen destacados si están disponibles. La ficha solo muestra los valores proporcionados. Un cero explícito es un valor válido.

## Diseño y recursos

El nombre, subtítulo, categorías y vocabulario están en `assets/js/config.mjs`. Los colores, tipografías y medidas comunes están al principio de `assets/css/site.css`. `assets/js/model.mjs` centraliza la lectura, el resumen, la búsqueda y el escalado. El navegador solo descarga el índice para la portada y el JSON individual para cada ficha.

La imagen de portada, la ilustración provisional y las imágenes de las diez primeras recetas se generaron con IA para esta web. Las imágenes de los platos ilustran una ración aproximada a partir de sus ingredientes y su preparación. Fraunces, DM Sans y Caveat se sirven localmente con sus licencias SIL Open Font License en `assets/fonts/`.
