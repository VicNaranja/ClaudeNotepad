# ClaudeNotepad

Bloc de notas de escritorio en tres columnas: proyectos | notas y secciones (navegables, con ←) | editor. Sin botón de guardar: todo se guarda solo.

## Estructura
- `src/main.js`: proceso principal de Electron. Ventana, lectura y escritura del JSON de datos (escritura atómica, copia `.bak` al abrir) y tamaño de la ventana.
- `src/preload.js`: expone `window.storage` (load, save, saveSync).
- `src/index.html`, `src/styles.css`, `src/renderer.js`: interfaz en HTML, CSS y JS sin framework. Sin `window.storage` usa localStorage, así que puede probarse en un navegador.

Lo personal de cada equipo (ruta de los datos reales, cómo se abre la app) va en `CLAUDE.local.md`, que no se sube a git.

## Datos
- Fichero `ClaudeNotepad-datos.json`. Prioridad: `NOTEPAD_DATA_DIR` (pruebas) > `--data-dir` > junto al `.exe` portable (`PORTABLE_EXECUTABLE_DIR`) > userData de Electron.
- Las pruebas, siempre con `NOTEPAD_DATA_DIR` apuntando a una carpeta distinta de la de los datos reales.
- Guardado: 400 ms después de cada cambio y de forma síncrona en `beforeunload`.
- Al abrir: si el fichero se lee bien, se copia a `.bak.json`. Si existe pero no se puede leer, se aparta como `.danado-<fecha>.json`, se carga el `.bak` y la copia buena no se toca. La marca BOM se ignora.
- Para preparar datos de prueba no usar `Get-Content`/`Set-Content` de PowerShell 5.1: leen UTF-8 como ANSI y estropean las tildes. Usar bash, Python o `Copy-Item`.

## Comandos
- `npm start`: ejecuta la app en desarrollo.
- `npm run dist`: genera `dist/ClaudeNotepad.exe` (portable, sin instalación).

## Gotchas
- Desde la terminal de VS Code/Claude Code, `ELECTRON_RUN_AS_NODE=1` está definida y Electron arranca como Node (`ipcMain` es undefined). Hay que quitarla antes de lanzar: `Remove-Item Env:ELECTRON_RUN_AS_NODE`.
- La app es de instancia única. Si ya hay una abierta, una instancia de prueba se cierra sola y enfoca la existente. Para probar sin tocarla: `electron.exe . --user-data-dir=<carpeta temporal>` con `NOTEPAD_DATA_DIR` apuntando a otra carpeta. La ventana ya abierta no se cierra: tiene los datos reales.
- Al probar la interfaz en un navegador con `python -m http.server`, desactivar la caché, que si no carga el CSS antiguo.
- npm 11 no ejecutó el script de instalación de `electron`. Si falta `node_modules/electron/dist/electron.exe`: `node node_modules/electron/install.js`.
