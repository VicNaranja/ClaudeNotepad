<div align="center">

# ClaudeNotepad

**Un bloc de notas de escritorio en tres columnas, sin botón de guardar.**
Proyectos, secciones y notas a la izquierda; el editor a la derecha. Todo se guarda solo.

![Recorrido por ClaudeNotepad](docs/demo.gif)

<sub>Recorrido de 15 segundos · [ver en MP4](docs/demo.mp4)</sub>

</div>

---

## Índice

- [Tres columnas](#tres-columnas)
- [Secciones dentro de secciones](#secciones-dentro-de-secciones)
- [Títulos, listas y tareas](#títulos-listas-y-tareas)
- [JSON: de texto pegado a JSON legible](#json-de-texto-pegado-a-json-legible)
- [CSV: de texto a tabla](#csv-de-texto-a-tabla)
- [Comparar dos notas](#comparar-dos-notas)
- [Buscar en todas las notas](#buscar-en-todas-las-notas)
- [Buscar y reemplazar en la nota](#buscar-y-reemplazar-en-la-nota)
- [Tres modos de visión](#tres-modos-de-visión)
- [Atajos de teclado](#atajos-de-teclado)
- [Instalación y uso](#instalación-y-uso)
- [Dónde se guardan los datos](#dónde-se-guardan-los-datos)

---

## Tres columnas

**Proyectos | notas y secciones | editor.** Al elegir un proyecto se ven sus notas, y al elegir una nota se abre en el editor. No hay botón de guardar: cada cambio se escribe en disco a los 400 ms, y también al cerrar la ventana.

![Vista general: proyectos, notas y editor](docs/img/01-vista-general.png)

- Doble clic en un proyecto o en una nota para renombrarlo. Al pasar el ratón por encima aparecen los botones ↑ ↓ ✎ ✕.
- Las notas y los proyectos se reordenan arrastrándolos. Si arrastras una nota sobre otro proyecto, se mueve a ese proyecto.

## Secciones dentro de secciones

Las notas se agrupan en **secciones** (carpetas), y una sección puede tener otras dentro. Al entrar en una sección, la segunda columna muestra su contenido y su nombre. Con la flecha **←** se vuelve atrás.

![Dentro de la sección «Restaurantes»](docs/img/02-secciones.png)

- Arrastra una nota sobre una sección para meterla dentro.
- Arrastra una nota hasta la cabecera (la de la ←) para sacarla de la sección.

## Títulos, listas y tareas

La barra del editor tiene **Título**, **Subtítulo** y **Texto** para dar estructura a la nota, además de **negrita**, viñetas, listas numeradas y **listas de tareas**. Un clic en la casilla marca la tarea, que queda tachada. Tab y Mayús+Tab sangran las listas. Al pegar se pega siempre texto plano, como en el Bloc de notas.

## JSON: de texto pegado a JSON legible

El botón **{ } JSON** formatea la selección o, si no hay nada seleccionado, la nota entera. Lo deja con sangría y con colores para propiedades, textos, números y literales.

El lector es tolerante: acepta **comillas simples, claves sin comillas, comas sobrantes y comentarios**. Mantiene el orden de las claves y los números tal cual, sin perder precisión. Si el JSON no es válido, avisa de la línea y la columna del error.

| Antes | Después |
|:---:|:---:|
| ![JSON copiado de un correo](docs/img/03a-json-antes.png) | ![JSON formateado y coloreado](docs/img/03b-json.png) |

## CSV: de texto a tabla

El botón **▦ CSV** convierte texto CSV en una tabla. La primera fila es la cabecera, y el separador se detecta solo (coma, punto y coma, tabulador, `|` o `:`). Los números y los importes se alinean a la derecha. Con el cursor dentro de una tabla, el mismo botón la devuelve a texto CSV.

| Antes | Después |
|:---:|:---:|
| ![Texto CSV con punto y coma](docs/img/04a-csv-antes.png) | ![Tabla con dos columnas seleccionadas](docs/img/04b-csv.png) |

**Trabajar con columnas:**

- Clic en una cabecera para seleccionar la columna. Ctrl+clic añade columnas sueltas y Mayús+clic selecciona un rango.
- **⧉ Copiar columnas** (Ctrl+C) copia las columnas seleccionadas como texto, con el separador de la tabla.
- **✕ Borrar columnas** (Supr) las elimina.
- Doble clic en una cabecera para editarla.

**⇄ Separador** cambia el separador de un texto CSV, o el de la tabla donde está el cursor (es el que se usa al copiar columnas):

![Cambiar el separador de la tabla](docs/img/05-separador.png)

## Comparar dos notas

**Ctrl+clic** en dos notas las marca, aunque estén en secciones o proyectos distintos, y **Comparar** muestra las diferencias al estilo git. Se ven las líneas quitadas en rojo, las añadidas en verde, los números de línea de cada versión y el total de cambios. **⇄ Invertir** cambia el orden de las dos notas.

![Diferencias entre «Requisitos v1» y «Requisitos v2»](docs/img/06b-comparar.png)

## Buscar en todas las notas

**Ctrl+Mayús+F** (o la lupa) busca en todas las notas de todos los proyectos. Cada resultado muestra el proyecto, la ruta de secciones y un fragmento con la coincidencia resaltada. Con ↑ ↓ e Intro se abre la nota en el punto encontrado.

![Búsqueda global de «horno»](docs/img/07-buscar.png)

## Buscar y reemplazar en la nota

**Ctrl+F** busca dentro de la nota abierta y **Ctrl+H** muestra también reemplazar, de una en una o todas a la vez.

![Buscar «mirador» y reemplazar por «miradouro»](docs/img/08-reemplazar.png)

## Tres modos de visión

El botón de modo, junto a la lupa, cambia de modo en este orden: **claro → oscuro → MS-DOS**. Su icono es un sol, una luna o una pantalla, según el modo en que estés. El modo elegido se recuerda al volver a abrir la app.

| Claro | Oscuro | MS-DOS |
|:---:|:---:|:---:|
| ![Modo claro](docs/img/01-vista-general.png) | ![Modo oscuro](docs/img/10-modo-oscuro.png) | ![Modo MS-DOS](docs/img/11-modo-msdos.png) |

---

## Atajos de teclado

| Atajo | Acción |
|---|---|
| `Ctrl+Mayús+F` | Buscar en todas las notas |
| `Ctrl+F` | Buscar en la nota |
| `Ctrl+H` | Buscar y reemplazar en la nota |
| `Intro` / `Mayús+Intro` | Siguiente / anterior coincidencia |
| `Ctrl+B` | Negrita |
| `Tab` / `Mayús+Tab` | Sangrar / quitar sangría en listas |
| `Ctrl+clic` en una nota | Marcarla para comparar |
| `Ctrl+C` / `Supr` | Copiar / borrar las columnas seleccionadas |
| `Esc` | Cerrar la barra o el panel abierto |

## Instalación y uso

Requiere [Node.js](https://nodejs.org/).

```bash
npm install
npm start          # abre la app
npm run dist       # genera dist/ClaudeNotepad.exe (portable, sin instalación)
```

La interfaz es HTML, CSS y JavaScript sin framework, sobre [Electron](https://www.electronjs.org/). Si se sirve la carpeta `src/` y se abre en un navegador sin Electron, guarda en `localStorage`.

## Dónde se guardan los datos

Todo va en un único fichero, `ClaudeNotepad-datos.json`. La carpeta se decide al arrancar, por este orden:

1. La variable de entorno `NOTEPAD_DATA_DIR`.
2. El argumento `--data-dir="carpeta"`, por ejemplo en un acceso directo.
3. La carpeta del `.exe`, si es la versión portable.
4. La carpeta de datos de usuario de Electron (`%APPDATA%\ClaudeNotepad`).

Cada vez que se abre la app, el fichero se copia a `ClaudeNotepad-datos.bak.json`. Si el fichero principal no se puede leer, se aparta con la fecha en el nombre y se carga la copia. La escritura es atómica, así que un cierre a medias no deja el fichero estropeado.
