// Interfaz: proyectos, explorador de notas/secciones y editor. Todo se guarda solo.
//
// Modelo de datos:
//   state.projects = [{ id, name, items, path, lastNoteId }]
//   items = [{ id, type: 'note', title, content } | { id, type: 'section', title, items }]
//   path = ids de las secciones abiertas en la segunda columna (de fuera a dentro)
(function () {
  'use strict';

  // ---------- Almacenamiento ----------
  // En la app (Electron) se guarda en un fichero JSON a través de window.storage.
  // Abierto directamente en un navegador, se usa localStorage como respaldo.
  const LS_KEY = 'claudenotepad';
  const store = window.storage || {
    load: () => { try { return JSON.parse(localStorage.getItem(LS_KEY)); } catch { return null; } },
    save: (d) => { localStorage.setItem(LS_KEY, JSON.stringify(d)); return Promise.resolve(true); },
    saveSync: (d) => { localStorage.setItem(LS_KEY, JSON.stringify(d)); return true; },
  };

  const state = store.load() || {};
  state.projects = state.projects || [];
  state.projects.forEach((p) => { p.items = p.items || []; p.path = p.path || []; });

  let saveTimer = null;
  let dirty = false;

  function scheduleSave() {
    dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 400);
  }

  function flush() {
    clearTimeout(saveTimer);
    if (!dirty) return;
    dirty = false;
    store.save(state).catch(() => { dirty = true; });
  }

  // Al cerrar la ventana se guarda lo pendiente de forma síncrona.
  window.addEventListener('beforeunload', () => {
    clearTimeout(saveTimer);
    if (dirty) { store.saveSync(state); dirty = false; }
  });

  // ---------- Utilidades ----------
  const $ = (id) => document.getElementById(id);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  const ICONS = {
    note: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"><path d="M4 1.5h5.5L13 5v9.5H4z"/><path d="M9.5 1.5V5H13"/><path d="M6 8.5h5M6 11h5" stroke-linecap="round"/></svg>',
    section: '<svg viewBox="0 0 16 16" fill="currentColor"><path d="M1.5 3.5c0-.6.4-1 1-1h3.6l1.5 1.6h5.9c.6 0 1 .4 1 1v7.4c0 .6-.4 1-1 1h-11c-.6 0-1-.4-1-1z"/></svg>',
    addNote: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><path d="M10.5 2H4.5v14h9V5z"/><path d="M10.5 2v3h3"/><path d="M9 8.5v5M6.5 11h5"/></svg>',
    addSection: '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round"><path d="M2 4.5c0-.6.4-1 1-1h3.8l1.6 1.7H15c.6 0 1 .4 1 1V14c0 .6-.4 1-1 1H3c-.6 0-1-.4-1-1z"/><path d="M9 7.8v4.6M6.7 10.1h4.6"/></svg>',
  };

  ICONS.moon = '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M14.5 11.2A6 6 0 0 1 6.8 3.5a6 6 0 1 0 7.7 7.7z"/></svg>';
  ICONS.sun = '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><circle cx="9" cy="9" r="3.2"/><path d="M9 1.8v1.8M9 14.4v1.8M1.8 9h1.8M14.4 9h1.8M3.9 3.9l1.3 1.3M12.8 12.8l1.3 1.3M3.9 14.1l1.3-1.3M12.8 5.2l1.3-1.3"/></svg>';

  ICONS.search = '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><circle cx="7.8" cy="7.8" r="4.8"/><path d="M11.4 11.4l4 4"/></svg>';
  ICONS.retro = '<svg viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" stroke-linecap="round"><rect x="2" y="3" width="14" height="10"/><path d="M5 7l2 1.5L5 10M8.5 10.5H11M6.5 15.5h5"/></svg>';

  const els = {
    projectList: $('projectList'),
    noteList: $('noteList'),
    projectsEmpty: $('projectsEmpty'),
    notesEmpty: $('notesEmpty'),
    addProject: $('addProject'),
    addNote: $('addNote'),
    addSection: $('addSection'),
    itemActions: $('itemActions'),
    back: $('back'),
    folderTitle: $('folderTitle'),
    toolbar: $('toolbar'),
    editor: $('editor'),
    editorEmpty: $('editorEmpty'),
    modal: $('modal'),
    modalText: $('modalText'),
    modalOk: $('modalOk'),
    modalCancel: $('modalCancel'),
  };
  els.addNote.innerHTML = ICONS.addNote;
  els.addSection.innerHTML = ICONS.addSection;

  const currentProject = () => state.projects.find((p) => p.id === state.selectedProjectId) || null;

  // Secciones abiertas (de fuera a dentro). Si alguna ya no existe, se recorta la ruta.
  function openSections() {
    const p = currentProject();
    if (!p) return [];
    const chain = [];
    let items = p.items;
    for (const id of p.path) {
      const s = items.find((it) => it.id === id && it.type === 'section');
      if (!s) break;
      chain.push(s);
      items = s.items;
    }
    if (chain.length !== p.path.length) p.path = chain.map((s) => s.id);
    return chain;
  }

  function currentFolderItems() {
    const p = currentProject();
    if (!p) return [];
    const chain = openSections();
    return chain.length ? chain[chain.length - 1].items : p.items;
  }

  function findNote(items, id) {
    for (const it of items) {
      if (it.type === 'note' && it.id === id) return it;
      if (it.type === 'section') {
        const r = findNote(it.items, id);
        if (r) return r;
      }
    }
    return null;
  }

  const currentNote = () => {
    const p = currentProject();
    return p && state.selectedNoteId ? findNote(p.items, state.selectedNoteId) : null;
  };

  function countInside(items) {
    let notes = 0, sections = 0;
    for (const it of items) {
      if (it.type === 'section') {
        sections++;
        const c = countInside(it.items);
        notes += c.notes;
        sections += c.sections;
      } else notes++;
    }
    return { notes, sections };
  }

  // ---------- Selección y navegación ----------
  function selectProject(id) {
    state.selectedProjectId = id;
    const p = currentProject();
    state.selectedNoteId = p && p.lastNoteId && findNote(p.items, p.lastNoteId) ? p.lastNoteId : null;
    scheduleSave();
    render();
  }

  function selectNote(id) {
    state.selectedNoteId = id;
    const p = currentProject();
    if (p) p.lastNoteId = id;
    scheduleSave();
    renderItems();
    renderEditor();
  }

  function enterSection(id) {
    const p = currentProject();
    openSections();
    p.path.push(id);
    scheduleSave();
    renderItems();
  }

  function goBack() {
    const p = currentProject();
    if (!p || !p.path.length) return;
    p.path.pop();
    scheduleSave();
    renderItems();
  }
  els.back.addEventListener('click', goBack);

  // ---------- Listas (proyectos y elementos comparten comportamiento) ----------
  // kind: 'project' | 'item'
  function itemsOf(kind) {
    return kind === 'project' ? state.projects : currentFolderItems();
  }

  const nameOf = (kind, it) => (kind === 'project' ? it.name : it.title);
  function setName(kind, it, value) {
    if (kind === 'project') it.name = value; else it.title = value;
  }

  function rerender(kind) {
    kind === 'project' ? renderProjects() : renderItems();
  }

  function move(kind, from, to) {
    const arr = itemsOf(kind);
    if (to < 0 || to >= arr.length || from === to) return;
    const [it] = arr.splice(from, 1);
    arr.splice(to, 0, it);
    scheduleSave();
    rerender(kind);
  }

  function buildList(kind, ul, selectedId) {
    const arr = itemsOf(kind);
    ul.textContent = '';
    arr.forEach((it, i) => {
      const isSection = kind === 'item' && it.type === 'section';
      const li = document.createElement('li');
      li.className = 'item' + (isSection ? ' section' : '') + (it.id === selectedId ? ' selected' : '') +
        (kind === 'item' && !isSection && isMarkedForCompare(it.id) ? ' cmp-sel' : '');
      li.draggable = true;

      if (kind === 'item') {
        const ico = document.createElement('span');
        ico.className = 'ico';
        ico.innerHTML = isSection ? ICONS.section : ICONS.note;
        li.appendChild(ico);
      }

      const name = document.createElement('span');
      name.className = 'name';
      name.textContent = nameOf(kind, it) || 'Sin título';
      name.title = name.textContent;
      li.appendChild(name);

      if (isSection) {
        const chev = document.createElement('span');
        chev.className = 'chev';
        chev.textContent = '›';
        li.appendChild(chev);
      }

      const actions = document.createElement('span');
      actions.className = 'actions';
      actions.append(
        actionBtn('↑', 'Subir', i === 0, () => move(kind, i, i - 1)),
        actionBtn('↓', 'Bajar', i === arr.length - 1, () => move(kind, i, i + 1)),
        actionBtn('✎', 'Renombrar', false, () => startRename(kind, li, it)),
        actionBtn('✕', 'Borrar', false, () => askDelete(kind, it), 'del'),
      );
      li.appendChild(actions);

      li.addEventListener('click', (e) => {
        if (li.classList.contains('renaming')) return;
        // Ctrl+clic en una nota: marcarla para comparar.
        if (kind === 'item' && !isSection && e.ctrlKey) { toggleCompare(it.id); return; }
        if (kind === 'project') { if (it.id !== state.selectedProjectId) selectProject(it.id); }
        else if (isSection) enterSection(it.id);
        else {
          clearCompare();
          closeDiff();
          if (it.id !== state.selectedNoteId) selectNote(it.id);
        }
      });
      // Doble clic renombra proyectos y notas (en las secciones el clic ya entra; se usa ✎).
      if (!isSection) li.addEventListener('dblclick', () => startRename(kind, li, it));
      addDrag(kind, li, i, it);
      ul.appendChild(li);
    });
  }

  function actionBtn(label, title, disabled, onClick, cls) {
    const b = document.createElement('button');
    b.textContent = label;
    b.title = title;
    b.disabled = disabled;
    if (cls) b.className = cls;
    b.addEventListener('click', (e) => { e.stopPropagation(); onClick(); });
    b.addEventListener('dblclick', (e) => e.stopPropagation());
    return b;
  }

  // ---------- Renombrar ----------
  function startRename(kind, li, it) {
    if (li.classList.contains('renaming')) return;
    li.classList.add('renaming');
    li.draggable = false;
    const nameEl = li.querySelector('.name');
    const input = document.createElement('input');
    input.className = 'rename';
    input.value = nameOf(kind, it);
    nameEl.replaceWith(input);
    input.focus();
    input.select();

    let done = false;
    const finish = (commit, viaEnter) => {
      if (done) return;
      done = true;
      const v = input.value.trim();
      if (commit && v) setName(kind, it, v);
      scheduleSave();
      rerender(kind);
      if (kind === 'item') renderEditor();
      if (viaEnter && kind === 'item' && it.type === 'note') focusEditorEnd();
    };
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); finish(true, true); }
      else if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    });
    input.addEventListener('blur', () => finish(true));
    input.addEventListener('click', (e) => e.stopPropagation());
    input.addEventListener('dblclick', (e) => e.stopPropagation());
  }

  // ---------- Arrastrar y soltar ----------
  // Reordena dentro de la misma lista. Una nota soltada sobre el centro de una sección entra en ella.
  let drag = null; // { kind, from, item }

  // Se está arrastrando una nota de la segunda columna.
  const draggingNote = () => !!(drag && drag.kind === 'item' && drag.item.type === 'note');

  function canDropInto(target) {
    return draggingNote() && target && target.type === 'section';
  }

  // Saca la nota de la lista actual (para meterla en otro sitio).
  function takeFromFolder(from) {
    drag = null;
    clearDropMarks();
    return currentFolderItems().splice(from, 1)[0];
  }

  function moveInto(from, section) {
    section.items.push(takeFromFolder(from));
    scheduleSave();
    renderItems();
  }

  // Sube la nota un nivel: de la sección abierta a la que la contiene (o a la raíz).
  function moveUp(from) {
    const p = currentProject();
    const chain = openSections();
    if (!chain.length) return;
    const parent = chain.length > 1 ? chain[chain.length - 2].items : p.items;
    parent.push(takeFromFolder(from));
    scheduleSave();
    renderItems();
  }

  // Mueve la nota a la raíz de otro proyecto (o a la raíz del actual si se está en una sección).
  function canMoveToProject(proj) {
    const cur = currentProject();
    return draggingNote() && proj && (proj !== cur || openSections().length > 0);
  }
  function moveToProject(from, proj) {
    const cur = currentProject();
    const it = takeFromFolder(from);
    proj.items.push(it);
    if (proj !== cur && state.selectedNoteId === it.id) {
      state.selectedNoteId = null;
      cur.lastNoteId = null;
    }
    scheduleSave();
    render();
  }

  // Cabecera de la segunda columna (con la ←): soltar una nota aquí la saca de la sección.
  const notesHead = $('notesHead');
  notesHead.addEventListener('dragover', (e) => {
    if (!draggingNote() || !openSections().length) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    notesHead.classList.add('drop-into');
  });
  notesHead.addEventListener('dragleave', (e) => {
    if (!notesHead.contains(e.relatedTarget)) notesHead.classList.remove('drop-into');
  });
  notesHead.addEventListener('drop', (e) => {
    if (!draggingNote() || !openSections().length) return;
    e.preventDefault();
    moveUp(drag.from);
  });

  function addDrag(kind, li, index, target) {
    li.addEventListener('dragstart', (e) => {
      drag = { kind, from: index, item: target };
      li.classList.add('dragging');
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', '');
    });
    li.addEventListener('dragend', () => {
      drag = null;
      li.classList.remove('dragging');
      clearDropMarks();
    });
    // Una nota arrastrada sobre un proyecto se mueve a ese proyecto.
    if (kind === 'project') {
      li.addEventListener('dragover', (e) => {
        if (!canMoveToProject(target)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        clearDropMarks();
        li.classList.add('drop-into');
      });
      li.addEventListener('drop', (e) => {
        if (!canMoveToProject(target)) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        moveToProject(drag.from, target);
      });
    }
    li.addEventListener('dragover', (e) => {
      if (!drag || drag.kind !== kind) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';
      const r = li.getBoundingClientRect();
      const y = (e.clientY - r.top) / r.height;
      clearDropMarks();
      if (canDropInto(target) && y > 0.25 && y < 0.75) li.classList.add('drop-into');
      else li.classList.add(y > 0.5 ? 'drop-after' : 'drop-before');
    });
    li.addEventListener('drop', (e) => {
      if (!drag || drag.kind !== kind) return;
      e.preventDefault();
      if (li.classList.contains('drop-into')) {
        const from = drag.from;
        clearDropMarks();
        moveInto(from, target);
        return;
      }
      const after = li.classList.contains('drop-after');
      let to = index + (after ? 1 : 0);
      if (drag.from < to) to -= 1;
      const from = drag.from;
      drag = null;
      clearDropMarks();
      move(kind, from, to);
    });
  }

  function clearDropMarks() {
    document.querySelectorAll('.drop-before, .drop-after, .drop-into')
      .forEach((el) => el.classList.remove('drop-before', 'drop-after', 'drop-into'));
  }

  // ---------- Crear y borrar ----------
  function addProject() {
    const p = { id: uid(), name: 'Nuevo proyecto', items: [], path: [] };
    state.projects.push(p);
    state.selectedProjectId = p.id;
    state.selectedNoteId = null;
    scheduleSave();
    render();
    const li = els.projectList.lastElementChild;
    li.scrollIntoView({ block: 'nearest' });
    startRename('project', li, p);
  }

  function addItem(type) {
    const p = currentProject();
    if (!p) return;
    const it = type === 'section'
      ? { id: uid(), type: 'section', title: 'Nueva sección', items: [] }
      : { id: uid(), type: 'note', title: 'Nueva nota', content: '' };
    currentFolderItems().push(it);
    if (type === 'note') { state.selectedNoteId = it.id; p.lastNoteId = it.id; }
    scheduleSave();
    renderItems();
    renderEditor();
    const li = els.noteList.lastElementChild;
    li.scrollIntoView({ block: 'nearest' });
    startRename('item', li, it);
  }

  function plural(n, one, many) { return `${n} ${n === 1 ? one : many}`; }

  function askDelete(kind, it) {
    let text;
    const contents = kind === 'project' ? it.items : (it.type === 'section' ? it.items : null);
    if (kind === 'project') text = `¿Borrar el proyecto «${it.name}»?`;
    else if (it.type === 'section') text = `¿Borrar la sección «${it.title}»?`;
    else text = `¿Borrar la nota «${it.title}»?`;
    if (contents) {
      const c = countInside(contents);
      const parts = [];
      if (c.sections) parts.push(plural(c.sections, 'sección', 'secciones'));
      if (c.notes) parts.push(plural(c.notes, 'nota', 'notas'));
      if (parts.length) text += ` Se borrará también todo lo que contiene: ${parts.join(' y ')}.`;
    }

    confirmDialog(text, () => {
      if (kind === 'project') {
        const i = state.projects.indexOf(it);
        state.projects.splice(i, 1);
        if (state.selectedProjectId === it.id) {
          const next = state.projects[Math.min(i, state.projects.length - 1)];
          selectProject(next ? next.id : null);
          return;
        }
      } else {
        const arr = currentFolderItems();
        arr.splice(arr.indexOf(it), 1);
        // Si la nota abierta estaba dentro de lo borrado, se cierra.
        const p = currentProject();
        if (state.selectedNoteId && !findNote(p.items, state.selectedNoteId)) {
          state.selectedNoteId = null;
          p.lastNoteId = null;
        }
      }
      scheduleSave();
      render();
    });
  }

  let modalAction = null;
  function confirmDialog(text, onOk) {
    els.modalText.textContent = text;
    modalAction = onOk;
    els.modal.hidden = false;
    els.modalCancel.focus();
  }
  function closeModal(ok) {
    els.modal.hidden = true;
    const action = modalAction;
    modalAction = null;
    if (ok && action) action();
  }
  els.modalOk.addEventListener('click', () => closeModal(true));
  els.modalCancel.addEventListener('click', () => closeModal(false));
  els.modal.addEventListener('mousedown', (e) => { if (e.target === els.modal) closeModal(false); });
  document.addEventListener('keydown', (e) => {
    if (els.modal.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); closeModal(false); }
  });

  els.addProject.addEventListener('click', addProject);
  els.addNote.addEventListener('click', () => addItem('note'));
  els.addSection.addEventListener('click', () => addItem('section'));

  // ---------- Editor ----------
  const editor = els.editor;
  let editorNoteId;

  function renderEditor() {
    const n = currentNote();
    const has = !!n;
    editor.hidden = !has;
    els.toolbar.classList.toggle('disabled', !has);
    els.editorEmpty.hidden = has;
    els.editorEmpty.textContent = currentProject() ? 'Selecciona o crea una nota' : '';
    if (!has) { editorNoteId = null; closeFind(false); return; }
    if (editorNoteId !== n.id) {
      editor.innerHTML = n.content || '';
      editor.scrollTop = 0;
      editorNoteId = n.id;
      colSel = null;
      delColsBtn.hidden = true;
      copyColsBtn.hidden = true;
      sepUi.bar.hidden = true;
      setHighlight('sel-match', null);
      runFind(true); // si la barra de búsqueda está abierta, busca en la nueva nota
    }
  }

  function focusEditorEnd() {
    if (editor.hidden) return;
    editor.focus();
    const r = document.createRange();
    r.selectNodeContents(editor);
    r.collapse(false);
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }

  function saveEditor() {
    const n = currentNote();
    if (!n) return;
    // La marca de columnas seleccionadas es solo visual: no se guarda.
    const html = editor.innerHTML.replace(/\s*\bcol-sel\b/g, '').replace(/ class=""/g, '');
    n.content = html === '<br>' ? '' : html;
    scheduleSave();
  }

  editor.addEventListener('input', (e) => {
    // Al pulsar Intro en una tarea marcada, la nueva tarea nace sin marcar.
    if (e.inputType === 'insertParagraph') {
      const li = caretElement() && caretElement().closest('li');
      if (li && li.classList.contains('done') && li.textContent === '') li.classList.remove('done');
    }
    saveEditor();
  });

  // ---------- Listas: viñetas, numeradas y tareas ----------
  function caretElement() {
    const s = getSelection();
    if (!s.rangeCount) return null;
    let n = s.anchorNode;
    if (n && n.nodeType === 3) n = n.parentNode;
    return n && n.nodeType === 1 && editor.contains(n) ? n : null;
  }
  function currentList() {
    const el = caretElement();
    const l = el && el.closest('ul, ol');
    return l && editor.contains(l) ? l : null;
  }
  function listKind(l) {
    if (!l) return null;
    if (l.closest('ul.checklist')) return 'check';
    return l.tagName === 'OL' ? 'ol' : 'ul';
  }

  function applyList(kind) {
    const l = currentList();
    const cur = listKind(l);
    const checklist = l && l.closest('ul.checklist');
    if (kind === cur) {
      // Mismo botón otra vez: se quita la lista.
      if (checklist) checklist.classList.remove('checklist');
      document.execCommand(kind === 'ol' ? 'insertOrderedList' : 'insertUnorderedList');
    } else if (kind === 'check') {
      if (cur !== 'ul') document.execCommand('insertUnorderedList');
      const nl = currentList();
      if (nl) nl.classList.add('checklist');
    } else if (kind === 'ul') {
      if (checklist) checklist.classList.remove('checklist');
      else document.execCommand('insertUnorderedList');
    } else if (kind === 'ol') {
      if (checklist) checklist.classList.remove('checklist');
      document.execCommand('insertOrderedList');
    }
    saveEditor();
  }

  // Clic en la casilla de una tarea: marcar / desmarcar.
  editor.addEventListener('mousedown', (e) => {
    const li = e.target.closest && e.target.closest('li');
    if (!li || !editor.contains(li) || !li.closest('ul.checklist')) return;
    if (e.clientX >= li.getBoundingClientRect().left) return; // clic en el texto, no en la casilla
    e.preventDefault();
    li.classList.toggle('done');
    saveEditor();
  });

  // Pegar siempre como texto plano, como el Bloc de notas.
  editor.addEventListener('paste', (e) => {
    e.preventDefault();
    document.execCommand('insertText', false, e.clipboardData.getData('text/plain'));
  });

  // Tabulador: dentro de una lista sangra (Mayús+Tab quita sangría); fuera, inserta una tabulación.
  editor.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !fb.bar.hidden) { e.preventDefault(); closeFind(false); return; }
    if (e.key !== 'Tab' || e.ctrlKey || e.altKey) return;
    e.preventDefault();
    if (currentList()) {
      document.execCommand(e.shiftKey ? 'outdent' : 'indent');
    } else if (!e.shiftKey) {
      document.execCommand('insertText', false, '\t');
    }
  });

  // Lo que se arrastra al editor desde otras apps entra también como texto plano.
  editor.addEventListener('drop', (e) => {
    e.preventDefault();
    const text = e.dataTransfer.getData('text/plain');
    if (!text) return;
    const pos = document.caretRangeFromPoint(e.clientX, e.clientY);
    if (pos) { const s = getSelection(); s.removeAllRanges(); s.addRange(pos); }
    document.execCommand('insertText', false, text);
  });

  // Barra de formato
  els.toolbar.addEventListener('mousedown', (e) => e.preventDefault()); // no robar el foco
  els.toolbar.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || editor.hidden) return;
    if (document.activeElement !== editor) editor.focus();
    if (b.dataset.cmd) {
      document.execCommand(b.dataset.cmd);
    } else if (b.dataset.list) {
      applyList(b.dataset.list);
    } else if (b.dataset.action === 'json') {
      formatJson();
    } else if (b.dataset.action === 'csv') {
      formatCsv();
    } else if (b.dataset.action === 'delcols') {
      deleteColumns();
    } else if (b.dataset.action === 'copycols') {
      copyColumns();
    } else if (b.dataset.action === 'sep') {
      openSepBar();
    } else if (b.dataset.block) {
      const cur = currentBlock();
      const target = (b.dataset.block === cur && cur !== 'div') ? 'div' : b.dataset.block;
      document.execCommand('formatBlock', false, target);
    }
    updateToolbar();
  });

  function currentBlock() {
    const v = (document.queryCommandValue('formatBlock') || '').toLowerCase();
    return v === 'h1' || v === 'h2' ? v : 'div';
  }

  function updateToolbar() {
    if (document.activeElement !== editor) return;
    const block = currentList() ? null : currentBlock(); // dentro de una lista no se marca «Texto»
    els.toolbar.querySelectorAll('button[data-block]').forEach((b) => {
      b.classList.toggle('active', b.dataset.block === block);
    });
    els.toolbar.querySelectorAll('button[data-cmd]').forEach((b) => {
      b.classList.toggle('active', document.queryCommandState(b.dataset.cmd));
    });
    const kind = listKind(currentList());
    els.toolbar.querySelectorAll('button[data-list]').forEach((b) => {
      b.classList.toggle('active', b.dataset.list === kind);
    });
  }
  document.addEventListener('selectionchange', updateToolbar);
  editor.addEventListener('blur', () => {
    els.toolbar.querySelectorAll('button').forEach((b) => b.classList.remove('active'));
  });

  // ---------- Aviso breve en el editor ----------
  const toastEl = $('toast');
  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastEl.hidden = true; }, 5000);
  }
  toastEl.addEventListener('click', () => { toastEl.hidden = true; });

  // ---------- Formatear JSON ----------
  // Lector "flojo": admite comillas simples, comas sobrantes, comentarios y claves sin comillas.
  // Devuelve un árbol propio (no objetos JS) para conservar el orden de las claves, las claves
  // repetidas y los números tal cual (sin perder precisión en números largos).
  function parseLooseJson(src) {
    let i = 0;
    const n = src.length;
    const err = (msg) => {
      const before = src.slice(0, i);
      const line = before.split('\n').length;
      const col = i - before.lastIndexOf('\n');
      throw new Error(`${msg} (línea ${line}, columna ${col})`);
    };
    const ws = () => {
      for (;;) {
        while (i < n && /\s/.test(src[i])) i++;
        if (src.startsWith('//', i)) { while (i < n && src[i] !== '\n') i++; }
        else if (src.startsWith('/*', i)) {
          const e = src.indexOf('*/', i + 2);
          if (e < 0) err('Comentario sin cerrar');
          i = e + 2;
        } else break;
      }
    };
    const ESC = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', 0: '\0' };
    const str = () => {
      const q = src[i++];
      let out = '';
      while (i < n) {
        const c = src[i++];
        if (c === q) return { t: 'str', v: out };
        if (c !== '\\') { out += c; continue; }
        const e = src[i++];
        if (e === 'u') {
          const h = src.substr(i, 4);
          if (!/^[0-9a-fA-F]{4}$/.test(h)) err('Escape \\u no válido');
          out += String.fromCharCode(parseInt(h, 16));
          i += 4;
        } else if (e !== '\n' && e !== undefined) out += ESC[e] !== undefined ? ESC[e] : e;
      }
      err('Falta cerrar un texto entre comillas');
    };
    const num = () => {
      const m = /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(src.slice(i));
      if (!m) err('Número no válido');
      i += m[0].length;
      let v = m[0].replace(/^\+/, '').replace(/^(-?)\./, '$10.').replace(/\.(?=[eE]|$)/, '');
      return { t: 'num', v };
    };
    const value = () => {
      ws();
      if (i >= n) err('El texto termina antes de tiempo');
      const c = src[i];
      if (c === '{') return obj();
      if (c === '[') return arr();
      if (c === '"' || c === "'") return str();
      if (/[-+.\d]/.test(c)) return num();
      const m = /^[A-Za-z_$][\w$]*/.exec(src.slice(i));
      if (m && ['true', 'false', 'null'].includes(m[0])) { i += m[0].length; return { t: 'lit', v: m[0] }; }
      err(m ? `Valor no válido «${m[0]}»` : `Carácter inesperado «${c}»`);
    };
    const obj = () => {
      i++;
      const e = [];
      ws();
      while (src[i] !== '}') {
        if (i >= n) err('Falta cerrar «}»');
        let k;
        if (src[i] === '"' || src[i] === "'") k = str().v;
        else {
          const m = /^[A-Za-z_$][\w$-]*/.exec(src.slice(i));
          if (!m) err('Se esperaba el nombre de una propiedad');
          k = m[0];
          i += k.length;
        }
        ws();
        if (src[i] !== ':') err('Falta «:» después de la propiedad');
        i++;
        e.push([k, value()]);
        ws();
        if (src[i] === ',') { i++; ws(); continue; }
        if (src[i] !== '}') err('Falta «,» o «}»');
      }
      i++;
      return { t: 'obj', e };
    };
    const arr = () => {
      i++;
      const e = [];
      ws();
      while (src[i] !== ']') {
        if (i >= n) err('Falta cerrar «]»');
        e.push(value());
        ws();
        if (src[i] === ',') { i++; ws(); continue; }
        if (src[i] !== ']') err('Falta «,» o «]»');
      }
      i++;
      return { t: 'arr', e };
    };
    const v = value();
    ws();
    if (i < n) err('Hay texto de más después del JSON');
    return v;
  }

  const escHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  // JSON con sangría de 2 espacios y colores (clase por tipo: propiedad, texto, número, literal).
  function jsonToHtml(v, ind) {
    const I = '  ';
    if (v.t === 'obj' || v.t === 'arr') {
      const [open, close] = v.t === 'obj' ? ['{', '}'] : ['[', ']'];
      if (!v.e.length) return open + close;
      const lines = v.e.map((item) => {
        if (v.t === 'arr') return ind + I + jsonToHtml(item, ind + I);
        const [k, val] = item;
        return `${ind}${I}<span class="jk">${escHtml(JSON.stringify(k))}</span>: ${jsonToHtml(val, ind + I)}`;
      });
      return `${open}\n${lines.join(',\n')}\n${ind}${close}`;
    }
    if (v.t === 'str') return `<span class="js">${escHtml(JSON.stringify(v.v))}</span>`;
    if (v.t === 'num') return `<span class="jn">${escHtml(v.v)}</span>`;
    return `<span class="jl">${v.v}</span>`;
  }

  function formatJson() {
    const s = getSelection();
    const hasSel = s.rangeCount && !s.isCollapsed && editor.contains(s.anchorNode) && editor.contains(s.focusNode);
    const src = hasSel ? s.toString() : editor.innerText;
    if (!src.trim()) { toast('No hay texto que formatear'); return; }
    let tree;
    try { tree = parseLooseJson(src); }
    catch (e) { toast('No es un JSON válido: ' + e.message); return; }
    if (!hasSel) {
      const r = document.createRange();
      r.selectNodeContents(editor);
      s.removeAllRanges();
      s.addRange(r);
    }
    document.execCommand('insertHTML', false, `<div class="json">${jsonToHtml(tree, '')}</div>`);
    saveEditor();
  }

  // ---------- CSV a tabla ----------
  // Lee CSV con campos entre comillas (que pueden llevar separadores, comillas dobles "" y saltos de línea).
  function parseCsv(text, delim) {
    const rows = [];
    let row = [];
    let field = '';
    let quoted = false;
    let wasQuoted = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (quoted) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else quoted = false;
        } else field += c;
        continue;
      }
      if (c === '"' && field.trim() === '') { quoted = true; wasQuoted = true; field = ''; continue; }
      if (c === delim) { row.push(wasQuoted ? field : field.trim()); field = ''; wasQuoted = false; continue; }
      if (c === '\r') continue;
      if (c === '\n') {
        row.push(wasQuoted ? field : field.trim());
        rows.push(row);
        row = []; field = ''; wasQuoted = false;
        continue;
      }
      field += c;
    }
    if (quoted) return null; // comillas sin cerrar
    if (field !== '' || row.length) { row.push(wasQuoted ? field : field.trim()); rows.push(row); }
    return rows.filter((r) => !(r.length === 1 && r[0] === ''));
  }

  // Elige el separador (, ; tabulador | :) que da el mismo número de columnas en casi todas las filas.
  // A igualdad, gana el primero de la lista.
  function detectCsv(text) {
    let best = null;
    for (const d of [',', ';', '\t', '|', ':']) {
      const rows = parseCsv(text, d);
      if (!rows || rows.length < 2) continue;
      const cols = rows[0].length;
      if (cols < 2) continue;
      const same = rows.filter((r) => r.length === cols).length / rows.length;
      if (same < 0.8) continue;
      const score = same * 1000 + cols;
      if (!best || score > best.score) best = { rows, cols, score, delim: d };
    }
    return best;
  }

  const looksNumeric = (s) => /^[-+]?\d[\d.,]*\s?(%|€)?$/.test(s);

  // Bloque de líneas alrededor del cursor: se corta en las tablas y en las líneas en blanco.
  function caretBlockRange() {
    const s = getSelection();
    if (!s.rangeCount || !editor.contains(s.anchorNode)) return null;
    let top;
    if (s.anchorNode === editor) top = editor.childNodes[Math.min(s.anchorOffset, editor.childNodes.length - 1)];
    else { top = s.anchorNode; while (top.parentNode !== editor) top = top.parentNode; }
    // Corta en tablas (también si van dentro de otro bloque, como deja a veces el editor) y en líneas en blanco.
    const isBoundary = (x) => x.nodeType === 1 &&
      (x.matches('table') || !!x.querySelector('table') || (x.matches('div, p') && x.textContent.trim() === ''));
    if (!top || isBoundary(top)) return null;
    let first = top;
    let last = top;
    while (first.previousSibling && !isBoundary(first.previousSibling)) first = first.previousSibling;
    while (last.nextSibling && !isBoundary(last.nextSibling)) last = last.nextSibling;
    const r = document.createRange();
    r.setStartBefore(first);
    r.setEndAfter(last);
    return r;
  }

  // Tabla → texto CSV con su separador original (lo contrario de formatCsv). Se deshace con Ctrl+Z.
  function tableToCsvText(table) {
    const rows = [...table.rows].map((row) => [...row.cells].map((c) => c.innerText.replace(/\n$/, '')));
    const sep = tableSep(table);
    clearColSel();
    editor.focus();
    // Si la tabla va dentro de un bloque que solo contiene la tabla (y líneas vacías), se sustituye el bloque entero.
    let target = table;
    let top = table;
    while (top.parentNode !== editor) top = top.parentNode;
    if (top !== table && top.textContent === table.textContent) target = top;
    const s = getSelection();
    const r = document.createRange();
    r.selectNode(target);
    s.removeAllRanges();
    s.addRange(r);
    // Una línea por <div> y una línea en blanco al final, para que el bloque no se pegue al texto de debajo.
    const lines = toCsvText(rows, sep).split('\n');
    const html = lines.map((l) => `<div>${l ? escHtml(l) : '<br>'}</div>`).join('') + '<div><br></div>';
    document.execCommand('insertHTML', false, html);
    saveEditor();
    toast(`Tabla convertida en texto CSV (separador: ${sepName(sep)})`);
  }

  function formatCsv() {
    const s = getSelection();
    // Con el cursor dentro de una tabla: el botón la devuelve a texto (nunca se relee la tabla como texto,
    // porque las celdas con saltos de línea se partirían en filas nuevas).
    const anchorEl = s.rangeCount && editor.contains(s.anchorNode)
      ? (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement) : null;
    const inTable = (colSel && colSel.table) || (anchorEl && anchorEl.closest('table.csv'));
    if (inTable) { tableToCsvText(inTable); return; }
    // Sin selección en una nota que ya tiene tablas: se convierte solo el bloque donde está el cursor
    // (líneas seguidas, hasta una tabla o una línea en blanco).
    const selected = s.rangeCount && !s.isCollapsed && editor.contains(s.anchorNode) && editor.contains(s.focusNode);
    if (!selected && editor.querySelector('table.csv')) {
      const block = caretBlockRange();
      if (!block) { toast('Pon el cursor en el texto CSV que quieres convertir, o selecciónalo'); return; }
      s.removeAllRanges();
      s.addRange(block);
    }
    const hasSel = s.rangeCount && !s.isCollapsed && editor.contains(s.anchorNode) && editor.contains(s.focusNode);
    const touchesTable = hasSel ? !!s.getRangeAt(0).cloneContents().querySelector('table') : !!editor.querySelector('table.csv');
    if (touchesTable) {
      toast(hasSel
        ? 'La selección incluye una tabla. Para volver a pasarla a texto, pon el cursor dentro de la tabla y pulsa ▦ CSV.'
        : 'La nota ya tiene una tabla. Para pasarla a texto, pon el cursor dentro y pulsa ▦ CSV; para convertir otro texto, selecciónalo.');
      return;
    }
    const src = hasSel ? s.toString() : editor.innerText;
    if (!src.trim()) { toast('No hay texto que convertir'); return; }
    const csv = detectCsv(src);
    if (!csv) {
      toast('No parece un CSV: no encuentro un separador (coma, punto y coma, tabulador, | o :) que dé las mismas columnas en todas las filas');
      return;
    }
    const cell = (tag, v) => `<${tag}${tag === 'td' && looksNumeric(v) ? ' class="num"' : ''}>${escHtml(v)}</${tag}>`;
    const pad = (r) => r.concat(Array(Math.max(0, csv.cols - r.length)).fill(''));
    const [head, ...body] = csv.rows;
    // data-sep guarda el separador original (se usa al copiar columnas como texto).
    const html = `<table class="csv" data-sep="${escHtml(csv.delim === '\t' ? 'tab' : csv.delim)}"><thead><tr>` + pad(head).map((v) => cell('th', v)).join('') + '</tr></thead><tbody>' +
      body.map((r) => '<tr>' + pad(r).map((v) => cell('td', v)).join('') + '</tr>').join('') +
      '</tbody></table><div><br></div>';
    if (!hasSel) {
      const r = document.createRange();
      r.selectNodeContents(editor);
      s.removeAllRanges();
      s.addRange(r);
    }
    document.execCommand('insertHTML', false, html);
    saveEditor();
  }

  // ---------- Seleccionar y borrar columnas de una tabla CSV ----------
  // Clic en la cabecera: selecciona la columna. Ctrl+clic: añade/quita. Mayús+clic: rango.
  // Doble clic: editar el texto de la cabecera. Supr o el botón: borrar. Esc o clic fuera: deseleccionar.
  let colSel = null; // { table, cols: Set de índices, anchor }
  const delColsBtn = $('delColsBtn');
  const copyColsBtn = $('copyColsBtn');

  function paintColSel() {
    editor.querySelectorAll('.col-sel').forEach((c) => c.classList.remove('col-sel'));
    if (colSel) {
      for (const row of colSel.table.rows) {
        for (const c of row.cells) if (colSel.cols.has(c.cellIndex)) c.classList.add('col-sel');
      }
    }
    delColsBtn.hidden = !colSel;
    copyColsBtn.hidden = !colSel;
    if (colSel) {
      const n = colSel.cols.size;
      delColsBtn.textContent = `✕ Borrar columna${n === 1 ? '' : 's'} (${n})`;
      copyColsBtn.textContent = `⧉ Copiar columna${n === 1 ? '' : 's'} (${n})`;
    }
  }
  function clearColSel() {
    if (!colSel) return;
    colSel = null;
    paintColSel();
  }

  editor.addEventListener('mousedown', (e) => {
    const th = e.target.closest && e.target.closest('table.csv th');
    if (!th || !editor.contains(th)) return;
    if (e.detail >= 2) { clearColSel(); return; } // doble clic: editar la cabecera
    e.preventDefault();
    const table = th.closest('table');
    const idx = th.cellIndex;
    if (!colSel || colSel.table !== table || (!e.ctrlKey && !e.shiftKey)) {
      colSel = { table, cols: new Set([idx]), anchor: idx };
    } else if (e.shiftKey) {
      colSel.cols = new Set();
      for (let k = Math.min(colSel.anchor, idx); k <= Math.max(colSel.anchor, idx); k++) colSel.cols.add(k);
    } else {
      if (colSel.cols.has(idx)) colSel.cols.delete(idx); else colSel.cols.add(idx);
      colSel.anchor = idx;
      if (!colSel.cols.size) colSel = null;
    }
    paintColSel();
  });

  // Clic en cualquier otro sitio: se quita la selección de columnas.
  document.addEventListener('mousedown', (e) => {
    if (!colSel || !e.target.closest) return;
    if (e.target.closest('table.csv th') || e.target.closest('#delColsBtn') || e.target.closest('#copyColsBtn')) return;
    clearColSel();
  }, true);

  document.addEventListener('keydown', (e) => {
    if (!colSel) return;
    if (e.ctrlKey && !e.altKey && e.key.toLowerCase() === 'c') { e.preventDefault(); e.stopPropagation(); copyColumns(); }
    else if (e.key === 'Delete') { e.preventDefault(); e.stopPropagation(); deleteColumns(); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); clearColSel(); }
    else if (!['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) clearColSel();
  }, true);

  // Se reescribe la tabla con insertHTML para que Ctrl+Z recupere las columnas.
  function deleteColumns() {
    if (!colSel) return;
    const { table, cols } = colSel;
    colSel = null;
    paintColSel();
    const total = table.rows[0] ? table.rows[0].cells.length : 0;
    editor.focus();
    const s = getSelection();
    const r = document.createRange();
    r.selectNode(table);
    s.removeAllRanges();
    s.addRange(r);
    if (cols.size >= total) {
      document.execCommand('delete');
    } else {
      const clone = table.cloneNode(true);
      for (const row of clone.rows) {
        [...row.cells].filter((c) => cols.has(c.cellIndex)).forEach((c) => c.remove());
      }
      document.execCommand('insertHTML', false, clone.outerHTML);
    }
    saveEditor();
    toast(`${cols.size} columna${cols.size === 1 ? '' : 's'} borrada${cols.size === 1 ? '' : 's'} (Ctrl+Z para deshacer)`);
  }

  // ---------- Separadores CSV ----------
  const SEP_NAMES = { ',': 'coma (,)', ';': 'punto y coma (;)', '\t': 'tabulador', '|': 'barra (|)', ':': 'dos puntos (:)' };
  const sepName = (d) => SEP_NAMES[d] || `«${d}»`;
  // Separador guardado en la tabla (las tablas creadas antes de guardarlo usan ";").
  function tableSep(table) {
    const s = table.dataset.sep;
    return s === 'tab' ? '\t' : s || ';';
  }

  // Un valor lleva comillas si contiene el separador, comillas, saltos de línea o espacios en los extremos.
  function csvField(v, sep) {
    return v.includes(sep) || /["\r\n]/.test(v) || /^\s|\s$/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
  }
  const toCsvText = (rows, sep) => rows.map((r) => r.map((v) => csvField(v, sep)).join(sep)).join('\n');

  // ---------- Copiar columnas seleccionadas (Ctrl+C o botón) ----------
  // Se copian como tabla (para Excel, Word, Teams…) y como texto CSV con el separador de la tabla.
  let pendingCopy = null;
  document.addEventListener('copy', (e) => {
    if (!pendingCopy) return;
    e.preventDefault();
    e.clipboardData.setData('text/plain', pendingCopy.text);
    e.clipboardData.setData('text/html', pendingCopy.html);
    pendingCopy = null;
  });

  function copyColumns() {
    if (!colSel) return;
    const { table, cols } = colSel;
    const rows = [...table.rows].map((row) => [...row.cells].filter((c) => cols.has(c.cellIndex)).map((c) => c.innerText.replace(/\n$/, '')));
    const sep = tableSep(table);
    const html = '<table>' + rows.map((r, i) => '<tr>' + r.map((v) => (i === 0 ? `<th>${escHtml(v)}</th>` : `<td>${escHtml(v)}</td>`)).join('') + '</tr>').join('') + '</table>';
    pendingCopy = { text: toCsvText(rows, sep), html };
    document.execCommand('copy');
    if (pendingCopy) { pendingCopy = null; toast('No se ha podido copiar'); return; }
    const n = cols.size;
    toast(`${n} columna${n === 1 ? '' : 's'} copiada${n === 1 ? '' : 's'} (separador: ${sepName(sep)})`);
  }

  // ---------- Cambiar el separador ----------
  // En texto CSV (selección o nota entera): reescribe el texto. En una tabla: cambia su separador para copiar.
  const sepUi = {
    bar: $('sepbar'), title: $('sepTitle'), from: $('sepFrom'), to: $('sepTo'),
    fromOther: $('sepFromOther'), toOther: $('sepToOther'),
    range: null, hasSel: false, table: null,
  };
  const SEP_OPTIONS = [[',', 'Coma ,'], [';', 'Punto y coma ;'], ['\t', 'Tabulador'], ['|', 'Barra |'], [':', 'Dos puntos :'], ['other', 'Otro…']];
  for (const sel of [sepUi.from, sepUi.to]) {
    for (const [v, label] of SEP_OPTIONS) {
      const o = document.createElement('option');
      o.value = v;
      o.textContent = label;
      sel.appendChild(o);
    }
  }
  const syncOther = () => {
    sepUi.fromOther.hidden = sepUi.from.value !== 'other' || sepUi.from.disabled;
    sepUi.toOther.hidden = sepUi.to.value !== 'other';
  };
  sepUi.from.addEventListener('change', syncOther);
  sepUi.to.addEventListener('change', syncOther);
  const sepValue = (sel, other) => (sel.value === 'other' ? other.value : sel.value);
  const setSepSelect = (sel, other, d) => {
    if (SEP_NAMES[d]) sel.value = d; else { sel.value = 'other'; other.value = d; }
  };

  function openSepBar() {
    if (editor.hidden) return;
    if (!fb.bar.hidden) closeFind(false); // los dos paneles ocupan el mismo sitio
    const s = getSelection();
    const inEditor = s.rangeCount && editor.contains(s.anchorNode);
    const anchorEl = inEditor ? (s.anchorNode.nodeType === 1 ? s.anchorNode : s.anchorNode.parentElement) : null;
    sepUi.table = (colSel && colSel.table) || (anchorEl && anchorEl.closest('table.csv')) || null;
    sepUi.hasSel = !!(inEditor && !s.isCollapsed && !sepUi.table);
    sepUi.range = sepUi.hasSel ? s.getRangeAt(0).cloneRange() : null;
    if (sepUi.table) {
      sepUi.title.textContent = 'Separador de esta tabla (se usa al copiar columnas)';
      setSepSelect(sepUi.from, sepUi.fromOther, tableSep(sepUi.table));
      sepUi.from.disabled = true;
    } else {
      const src = sepUi.hasSel ? s.toString() : editor.innerText;
      const csv = detectCsv(src);
      sepUi.title.textContent = (sepUi.hasSel ? 'Cambiar el separador del texto seleccionado' : 'Cambiar el separador de la nota') +
        (csv ? ` · detectado: ${sepName(csv.delim)}` : ' · no lo detecto, elígelo');
      setSepSelect(sepUi.from, sepUi.fromOther, csv ? csv.delim : ',');
      sepUi.from.disabled = false;
    }
    if (sepUi.to.value === sepValue(sepUi.from, sepUi.fromOther)) sepUi.to.value = sepUi.from.value === ',' ? ';' : ',';
    syncOther();
    sepUi.bar.hidden = false;
    sepUi.to.focus();
  }
  function closeSepBar() { sepUi.bar.hidden = true; }

  function applySep() {
    const from = sepValue(sepUi.from, sepUi.fromOther);
    const to = sepValue(sepUi.to, sepUi.toOther);
    if (!from || !to) { toast('Elige los dos separadores'); return; }
    if (sepUi.table) {
      sepUi.table.dataset.sep = to === '\t' ? 'tab' : to;
      saveEditor();
      closeSepBar();
      toast(`Separador de la tabla: ${sepName(to)}`);
      return;
    }
    if (from === to) { toast('El separador de origen y el nuevo son el mismo'); return; }
    editor.focus();
    const s = getSelection();
    const r = sepUi.range || (() => { const x = document.createRange(); x.selectNodeContents(editor); return x; })();
    s.removeAllRanges();
    s.addRange(r);
    const src = sepUi.hasSel ? s.toString() : editor.innerText;
    const rows = parseCsv(src, from);
    if (!rows || !rows.length) { toast('No se ha podido leer el CSV (¿comillas sin cerrar?)'); return; }
    document.execCommand('insertText', false, toCsvText(rows, to));
    saveEditor();
    closeSepBar();
    toast(`Separador cambiado de ${sepName(from)} a ${sepName(to)} en ${rows.length} fila${rows.length === 1 ? '' : 's'} (Ctrl+Z para deshacer)`);
  }

  $('sepApply').addEventListener('click', applySep);
  $('sepClose').addEventListener('click', closeSepBar);
  sepUi.bar.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') { e.preventDefault(); closeSepBar(); editor.focus(); }
    else if (e.key === 'Enter') { e.preventDefault(); applySep(); }
  });

  // ---------- Buscador (Ctrl+Mayús+F): título y contenido de todas las notas ----------
  const search = {
    back: $('search'), input: $('searchInput'), list: $('searchResults'), empty: $('searchEmpty'),
    results: [], active: 0,
  };
  // Sin mayúsculas ni tildes ("reunion" encuentra "Reunión"). Conserva la longitud del texto.
  const fold = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const parser = new DOMParser();
  function plainText(html) {
    const spaced = (html || '').replace(/<(br|\/?(div|p|h1|h2|li|ul|ol|table|tr|td|th))\b[^>]*>/gi, ' ');
    return (parser.parseFromString(spaced, 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function* allNotes() {
    for (const p of state.projects) {
      const walk = function* (items, trail) {
        for (const it of items) {
          if (it.type === 'note') yield { project: p, note: it, trail };
          else yield* walk(it.items, trail.concat(it));
        }
      };
      yield* walk(p.items, []);
    }
  }

  // Añade a "parent" el texto con la coincidencia resaltada.
  function appendMarked(parent, text, start, len) {
    if (start < 0) { parent.append(text); return; }
    const mark = document.createElement('mark');
    mark.textContent = text.slice(start, start + len);
    parent.append(text.slice(0, start), mark, text.slice(start + len));
  }

  function runSearch() {
    const q = fold(search.input.value.trim());
    search.results = [];
    search.active = 0;
    search.list.textContent = '';
    search.empty.hidden = true;
    if (!q) return;
    for (const r of allNotes()) {
      const title = r.note.title || 'Sin título';
      const text = plainText(r.note.content);
      const ti = fold(title).indexOf(q);
      const ci = fold(text).indexOf(q);
      if (ti < 0 && ci < 0) continue;
      search.results.push(r);

      const li = document.createElement('li');
      const t = document.createElement('div');
      t.className = 'r-title';
      appendMarked(t, title, ti, q.length);
      const where = document.createElement('div');
      where.className = 'r-path';
      where.textContent = [r.project.name].concat(r.trail.map((s) => s.title)).join(' › ');
      li.append(t, where);
      if (ci >= 0) {
        const from = Math.max(0, ci - 40);
        const snippet = (from > 0 ? '…' : '') + text.slice(from, ci + q.length + 60);
        const sn = document.createElement('div');
        sn.className = 'r-snip';
        appendMarked(sn, snippet, ci - from + (from > 0 ? 1 : 0), q.length);
        li.append(sn);
      }
      const idx = search.results.length - 1;
      li.addEventListener('mousedown', (e) => { e.preventDefault(); openResult(idx); });
      search.list.appendChild(li);
      if (search.results.length >= 50) break;
    }
    search.empty.hidden = search.results.length > 0;
    highlightResult();
  }

  function highlightResult() {
    [...search.list.children].forEach((li, i) => li.classList.toggle('active', i === search.active));
    const a = search.list.children[search.active];
    if (a) a.scrollIntoView({ block: 'nearest' });
  }

  function openSearch() {
    search.back.hidden = false;
    search.input.focus();
    search.input.select();
    runSearch();
  }
  function closeSearch() {
    search.back.hidden = true;
  }

  function openResult(i) {
    const r = search.results[i];
    if (!r) return;
    const query = search.input.value.trim();
    closeSearch();
    state.selectedProjectId = r.project.id;
    r.project.path = r.trail.map((s) => s.id);
    state.selectedNoteId = r.note.id;
    r.project.lastNoteId = r.note.id;
    scheduleSave();
    render();
    // Cursor en la primera aparición dentro de la nota (si la hay).
    focusEditorStart();
    if (query && window.find) window.find(query, false, false, false, false, false, false);
  }

  function focusEditorStart() {
    if (editor.hidden) return;
    editor.focus();
    const r = document.createRange();
    r.selectNodeContents(editor);
    r.collapse(true);
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }

  search.input.addEventListener('input', runSearch);
  search.input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); search.active = Math.min(search.active + 1, search.results.length - 1); highlightResult(); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); search.active = Math.max(search.active - 1, 0); highlightResult(); }
    else if (e.key === 'Enter') { e.preventDefault(); openResult(search.active); }
    else if (e.key === 'Escape') { e.preventDefault(); closeSearch(); }
  });
  search.back.addEventListener('mousedown', (e) => { if (e.target === search.back) closeSearch(); });
  $('searchBtn').innerHTML = ICONS.search;
  $('searchBtn').addEventListener('click', openSearch);

  // ---------- Coincidencias dentro de la nota abierta ----------
  // Se marcan con la API de resaltado de CSS: no toca el contenido de la nota.
  const canHighlight = !!(window.CSS && CSS.highlights && window.Highlight);

  // Texto de la nota con un "\n" entre bloques, y dónde empieza cada nodo de texto.
  function noteTextIndex() {
    const segs = [];
    let text = '';
    let prevBlock = null;
    const w = document.createTreeWalker(editor, NodeFilter.SHOW_TEXT);
    for (let nd = w.nextNode(); nd; nd = w.nextNode()) {
      const block = nd.parentElement.closest('div, h1, h2, li, p, td, th');
      if (prevBlock && block !== prevBlock) text += '\n';
      segs.push({ node: nd, start: text.length });
      text += nd.data;
      prevBlock = block;
    }
    return { text, segs };
  }

  // Busca "query" sin distinguir mayúsculas ni tildes y devuelve objetos Range.
  function findRanges(query) {
    const q = fold(query);
    if (!q) return [];
    const { text, segs } = noteTextIndex();
    let folded = '';
    const map = [];
    for (let j = 0; j < text.length; j++) {
      for (const ch of fold(text[j])) { folded += ch; map.push(j); }
    }
    const point = (off, isEnd) => {
      for (let k = segs.length - 1; k >= 0; k--) {
        const sg = segs[k];
        if (isEnd ? off > sg.start : off >= sg.start) return [sg.node, Math.min(off - sg.start, sg.node.data.length)];
      }
      return [segs[0].node, 0];
    };
    const out = [];
    for (let at = folded.indexOf(q); at >= 0; at = folded.indexOf(q, at + q.length)) {
      const r = document.createRange();
      r.setStart(...point(map[at], false));
      r.setEnd(...point(map[at + q.length - 1] + 1, true));
      out.push(r);
    }
    return out;
  }

  function setHighlight(name, ranges) {
    if (!canHighlight) return;
    if (ranges && ranges.length) CSS.highlights.set(name, new Highlight(...ranges));
    else CSS.highlights.delete(name);
  }

  // ---------- Buscar y reemplazar en la nota (Ctrl+F / Ctrl+H) ----------
  const fb = {
    bar: $('findbar'), input: $('findInput'), count: $('findCount'),
    replaceRow: $('replaceRow'), replaceInput: $('replaceInput'), toggle: $('findToggle'),
    matches: [], cur: -1,
  };

  function openFind(withReplace) {
    if (editor.hidden) return;
    closeSepBar(); // los dos paneles ocupan el mismo sitio
    fb.bar.hidden = false;
    if (withReplace) showReplace(true);
    const s = getSelection();
    if (s.rangeCount && !s.isCollapsed && editor.contains(s.anchorNode)) {
      const t = s.toString();
      if (t && !t.includes('\n')) fb.input.value = t;
    }
    fb.input.focus();
    fb.input.select();
    runFind(true);
  }

  function closeFind(goToMatch) {
    fb.bar.hidden = true;
    const r = fb.matches[fb.cur];
    fb.matches = [];
    fb.cur = -1;
    setHighlight('find', null);
    setHighlight('find-current', null);
    if (goToMatch && r) {
      editor.focus();
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }
  }

  function showReplace(show) {
    fb.replaceRow.hidden = !show;
    fb.toggle.textContent = show ? '⌄' : '›';
    fb.toggle.title = show ? 'Ocultar reemplazar' : 'Mostrar reemplazar (Ctrl+H)';
  }

  function scrollToRange(r) {
    const rr = r.getBoundingClientRect();
    const er = editor.getBoundingClientRect();
    if (rr.top < er.top + 70 || rr.bottom > er.bottom - 20) editor.scrollTop += rr.top - er.top - er.height / 3;
  }

  // Recalcula las coincidencias. "fromStart": vuelve a la primera; si no, mantiene la posición.
  function runFind(fromStart) {
    if (fb.bar.hidden) return;
    fb.matches = fb.input.value ? findRanges(fb.input.value) : [];
    if (!fb.matches.length) fb.cur = -1;
    else if (fromStart || fb.cur < 0) fb.cur = 0;
    else fb.cur = Math.min(fb.cur, fb.matches.length - 1);
    paintFind();
  }

  function paintFind() {
    setHighlight('find', fb.matches);
    setHighlight('find-current', fb.cur >= 0 ? [fb.matches[fb.cur]] : null);
    fb.count.textContent = !fb.input.value ? '' : fb.matches.length ? `${fb.cur + 1} de ${fb.matches.length}` : 'Sin resultados';
    if (fb.cur >= 0) scrollToRange(fb.matches[fb.cur]);
  }

  function stepFind(dir) {
    if (!fb.matches.length) return;
    fb.cur = (fb.cur + dir + fb.matches.length) % fb.matches.length;
    paintFind();
  }

  // Reemplazos con insertText para que se puedan deshacer con Ctrl+Z.
  function replaceRanges(ranges) {
    const text = fb.replaceInput.value;
    const s = getSelection();
    editor.focus();
    for (const r of ranges) {
      s.removeAllRanges();
      s.addRange(r);
      document.execCommand('insertText', false, text);
    }
    s.collapseToEnd();
  }

  function replaceOne() {
    if (fb.cur < 0) return;
    const keep = fb.cur;
    replaceRanges([fb.matches[fb.cur]]);
    fb.replaceInput.focus();
    runFind(false);
    if (fb.matches.length) { fb.cur = keep % fb.matches.length; paintFind(); }
  }

  function replaceAll() {
    if (!fb.matches.length) return;
    const n = fb.matches.length;
    // De la última a la primera: los Range son "vivos" y se ajustan a los cambios anteriores.
    replaceRanges(fb.matches.slice().reverse());
    fb.replaceInput.focus();
    runFind(true);
    toast(`${n} reemplazo${n === 1 ? '' : 's'}`);
  }

  fb.input.addEventListener('input', () => runFind(true));
  fb.input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); stepFind(e.shiftKey ? -1 : 1); }
    else if (e.key === 'Escape') { e.preventDefault(); closeFind(true); }
  });
  fb.replaceInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); e.ctrlKey ? replaceAll() : replaceOne(); }
    else if (e.key === 'Escape') { e.preventDefault(); closeFind(true); }
  });
  $('findNext').addEventListener('click', () => stepFind(1));
  $('findPrev').addEventListener('click', () => stepFind(-1));
  $('findClose').addEventListener('click', () => closeFind(false));
  $('replaceOne').addEventListener('click', replaceOne);
  $('replaceAll').addEventListener('click', replaceAll);
  fb.toggle.addEventListener('click', () => showReplace(fb.replaceRow.hidden));

  // Al escribir en la nota con la barra abierta, se recalculan las coincidencias.
  let findTimer = null;
  editor.addEventListener('input', () => {
    if (fb.bar.hidden) return;
    clearTimeout(findTimer);
    findTimer = setTimeout(() => runFind(false), 150);
  });

  // ---------- Marcar todas las apariciones del texto seleccionado ----------
  let selTimer = null;
  function updateSelectionMatches() {
    const s = getSelection();
    const inEditor = s.rangeCount && !s.isCollapsed && editor.contains(s.anchorNode) && editor.contains(s.focusNode);
    const t = inEditor ? s.toString() : '';
    const ranges = t.trim() ? findRanges(t) : [];
    setHighlight('sel-match', ranges.length > 1 ? ranges : null);
  }
  document.addEventListener('selectionchange', () => {
    clearTimeout(selTimer);
    selTimer = setTimeout(updateSelectionMatches, 120);
  });

  // Atajos: Ctrl+F en la nota, Ctrl+H reemplazar, Ctrl+Mayús+F en todas las notas.
  document.addEventListener('keydown', (e) => {
    if (!e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'f' && e.shiftKey) { e.preventDefault(); openSearch(); }
    else if (k === 'f') { e.preventDefault(); if (editor.hidden) openSearch(); else openFind(false); }
    else if (k === 'h' && !editor.hidden) { e.preventDefault(); openFind(true); }
  });

  // ---------- Comparar dos notas (diferencias al estilo git) ----------
  // Ctrl+clic en una nota la marca; si hay una nota abierta, Ctrl+clic en otra marca las dos.
  // La marca se mantiene al cambiar de sección o de proyecto. No se guarda.
  let cmpSel = []; // ids de notas (máximo 2), en orden de selección
  const cmpUi = { bar: $('cmpBar'), info: $('cmpInfo'), go: $('cmpGo') };
  const diffUi = { view: $('diffView'), title: $('diffTitle'), stats: $('diffStats'), body: $('diffBody'), pair: null };

  function findNoteAnywhere(id) {
    for (const r of allNotes()) if (r.note.id === id) return r;
    return null;
  }
  function isMarkedForCompare(id) { return cmpSel.includes(id); }

  function toggleCompare(id) {
    cmpSel = cmpSel.filter((x) => findNoteAnywhere(x));
    if (cmpSel.includes(id)) cmpSel = cmpSel.filter((x) => x !== id);
    else {
      if (!cmpSel.length && currentNote() && state.selectedNoteId !== id) cmpSel = [state.selectedNoteId];
      cmpSel.push(id);
      if (cmpSel.length > 2) cmpSel = [cmpSel[0], id];
    }
    renderItems();
  }
  function clearCompare() {
    if (!cmpSel.length) return;
    cmpSel = [];
    renderItems();
  }
  function paintCompareBar() {
    cmpSel = cmpSel.filter((x) => findNoteAnywhere(x));
    cmpUi.bar.hidden = !cmpSel.length;
    if (!cmpSel.length) return;
    const names = cmpSel.map((id) => `«${findNoteAnywhere(id).note.title || 'Sin título'}»`);
    cmpUi.info.textContent = cmpSel.length === 2
      ? `${names[0]} y ${names[1]}`
      : `${names[0]} marcada. Ctrl+clic en otra nota para compararlas.`;
    cmpUi.go.hidden = cmpSel.length !== 2;
  }
  cmpUi.go.addEventListener('click', () => { if (cmpSel.length === 2) openDiff(cmpSel[0], cmpSel[1]); });
  $('cmpCancel').addEventListener('click', () => { clearCompare(); closeDiff(); });

  // Texto de una nota, línea a línea, tal como se ve en el editor.
  // (No se usa innerText: convierte cada línea vacía <div><br></div> en dos saltos de línea.)
  // Tareas como "[x] " / "[ ] ", viñetas como "• ", filas de tabla con las celdas separadas por tabulador.
  const BLOCK_TAGS = /^(DIV|P|H1|H2|UL|OL|LI|TABLE|THEAD|TBODY|TR)$/;
  function noteLines(note) {
    const root = parser.parseFromString(`<body>${note.content || ''}</body>`, 'text/html').body;
    const lines = [];
    let cur = null;
    const push = (s) => lines.push(...s.split('\n'));
    const flush = () => { if (cur !== null) { push(cur); cur = null; } };
    const walk = (node) => {
      for (const ch of node.childNodes) {
        if (ch.nodeType === 3) { cur = (cur || '') + ch.data; }
        else if (ch.nodeName === 'BR') { push(cur || ''); cur = null; }
        else if (ch.nodeName === 'TD' || ch.nodeName === 'TH') {
          cur = (cur === null ? '' : cur + '\t') + ch.textContent.replace(/\n/g, ' ');
        } else if (BLOCK_TAGS.test(ch.nodeName)) {
          flush();
          if (ch.nodeName === 'LI') {
            cur = ch.closest('ul.checklist') ? (ch.classList.contains('done') ? '[x] ' : '[ ] ') : '• ';
          }
          walk(ch);
          flush();
        } else if (ch.nodeType === 1) walk(ch);
      }
    };
    walk(root);
    flush();
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return lines;
  }

  // Diferencias línea a línea (algoritmo de Myers, el mismo tipo que usa git).
  function diffLines(a, b) {
    const n = a.length;
    const m = b.length;
    const max = n + m;
    const off = max + 1;
    const v = new Int32Array(2 * max + 3);
    const trace = [];
    for (let d = 0; d <= max; d++) {
      trace.push(v.slice());
      for (let k = -d; k <= d; k += 2) {
        let x = (k === -d || (k !== d && v[k - 1 + off] < v[k + 1 + off])) ? v[k + 1 + off] : v[k - 1 + off] + 1;
        let y = x - k;
        while (x < n && y < m && a[x] === b[y]) { x++; y++; }
        v[k + off] = x;
        if (x >= n && y >= m) return backtrack(trace, n, m, off);
      }
    }
    return [];
  }
  function backtrack(trace, n, m, off) {
    const ops = [];
    let x = n;
    let y = m;
    for (let d = trace.length - 1; d >= 0; d--) {
      const v = trace[d];
      const k = x - y;
      const prevK = (k === -d || (k !== d && v[k - 1 + off] < v[k + 1 + off])) ? k + 1 : k - 1;
      const prevX = v[prevK + off];
      const prevY = prevX - prevK;
      while (x > prevX && y > prevY) { ops.push({ t: ' ', a: x - 1, b: y - 1 }); x--; y--; }
      if (d > 0) {
        if (x === prevX) ops.push({ t: '+', b: y - 1 }); else ops.push({ t: '-', a: x - 1 });
      }
      x = prevX;
      y = prevY;
    }
    return ops.reverse();
  }

  const whereOf = (r) => [r.project.name].concat(r.trail.map((s) => s.title), r.note.title || 'Sin título').join(' › ');

  function openDiff(aId, bId) {
    const A = findNoteAnywhere(aId);
    const B = findNoteAnywhere(bId);
    if (!A || !B) return;
    const a = noteLines(A.note);
    const b = noteLines(B.note);
    if (a.length + b.length > 20000) { toast('Las notas son demasiado grandes para compararlas'); return; }
    const ops = diffLines(a, b);

    // Filas con números de línea (antigua / nueva).
    let o = 0;
    let nn = 0;
    const rows = ops.map((op) => {
      if (op.t === ' ') { o++; nn++; return { t: ' ', o, n: nn, text: a[op.a] }; }
      if (op.t === '-') { o++; return { t: '-', o, n: '', text: a[op.a] }; }
      nn++;
      return { t: '+', o: '', n: nn, text: b[op.b] };
    });
    const adds = rows.filter((r) => r.t === '+').length;
    const dels = rows.filter((r) => r.t === '-').length;

    // Cabecera: «A» (−) → «B» (+)
    diffUi.title.textContent = '';
    const nameA = document.createElement('span');
    nameA.className = 'diff-name-del';
    nameA.textContent = '− ' + whereOf(A);
    const nameB = document.createElement('span');
    nameB.className = 'diff-name-add';
    nameB.textContent = '+ ' + whereOf(B);
    diffUi.title.append(nameA, nameB);
    diffUi.stats.textContent = `+${adds} −${dels}`;

    // Bloques con 3 líneas de contexto, como git.
    const body = diffUi.body;
    body.textContent = '';
    if (!adds && !dels) {
      const same = document.createElement('div');
      same.className = 'diff-same';
      same.textContent = 'Las dos notas son idénticas';
      body.appendChild(same);
    } else {
      const C = 3;
      const keep = new Array(rows.length).fill(false);
      rows.forEach((r, i) => {
        if (r.t === ' ') return;
        for (let j = Math.max(0, i - C); j <= Math.min(rows.length - 1, i + C); j++) keep[j] = true;
      });
      let oldBefore = 0;
      let newBefore = 0;
      for (let i = 0; i < rows.length;) {
        if (!keep[i]) {
          if (rows[i].t !== '+') oldBefore++;
          if (rows[i].t !== '-') newBefore++;
          i++;
          continue;
        }
        let j = i;
        while (j < rows.length && keep[j]) j++;
        const seg = rows.slice(i, j);
        const oc = seg.filter((r) => r.t !== '+').length;
        const nc = seg.filter((r) => r.t !== '-').length;
        const hh = document.createElement('div');
        hh.className = 'dh';
        hh.textContent = `@@ -${oc ? oldBefore + 1 : oldBefore},${oc} +${nc ? newBefore + 1 : newBefore},${nc} @@`;
        body.appendChild(hh);
        for (const r of seg) {
          const line = document.createElement('div');
          line.className = 'dl ' + (r.t === '+' ? 'd-add' : r.t === '-' ? 'd-del' : 'd-ctx');
          const lo = document.createElement('span'); lo.className = 'ln'; lo.textContent = r.o;
          const ln = document.createElement('span'); ln.className = 'ln'; ln.textContent = r.n;
          const sg = document.createElement('span'); sg.className = 'sg'; sg.textContent = r.t;
          const tx = document.createElement('span'); tx.className = 'tx'; tx.textContent = r.text;
          line.append(lo, ln, sg, tx);
          body.appendChild(line);
        }
        oldBefore += oc;
        newBefore += nc;
        i = j;
      }
    }
    diffUi.pair = [aId, bId];
    diffUi.view.hidden = false;
    body.scrollTop = 0;
  }

  function closeDiff() {
    if (diffUi.view.hidden) return;
    diffUi.view.hidden = true;
    diffUi.pair = null;
  }
  $('diffClose').addEventListener('click', closeDiff);
  $('diffSwap').addEventListener('click', () => { if (diffUi.pair) openDiff(diffUi.pair[1], diffUi.pair[0]); });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !els.modal.hidden || !search.back.hidden) return;
    if (!diffUi.view.hidden) { e.preventDefault(); closeDiff(); }
    else if (cmpSel.length && !editor.contains(document.activeElement) && document.activeElement !== editor) clearCompare();
  });

  // ---------- Modos: claro → oscuro → MS-DOS ----------
  // El botón muestra el icono del modo actual; cada clic pasa al siguiente.
  const THEMES = ['light', 'dark', 'dos'];
  const THEME_INFO = {
    light: { icon: ICONS.sun, name: 'claro' },
    dark: { icon: ICONS.moon, name: 'oscuro' },
    dos: { icon: ICONS.retro, name: 'MS-DOS' },
  };
  const themeBtn = $('themeToggle');
  function applyTheme() {
    if (!THEMES.includes(state.theme)) state.theme = 'light';
    const cur = state.theme;
    const next = THEMES[(THEMES.indexOf(cur) + 1) % THEMES.length];
    document.body.classList.toggle('dark', cur === 'dark');
    document.body.classList.toggle('dos', cur === 'dos');
    themeBtn.innerHTML = THEME_INFO[cur].icon;
    themeBtn.title = `Modo ${THEME_INFO[cur].name} (clic: modo ${THEME_INFO[next].name})`;
    if (store.setTheme) store.setTheme(cur);
  }
  themeBtn.addEventListener('click', () => {
    state.theme = THEMES[(THEMES.indexOf(state.theme) + 1) % THEMES.length];
    applyTheme();
    scheduleSave();
  });
  applyTheme();

  // ---------- Pintado ----------
  function renderProjects() {
    buildList('project', els.projectList, state.selectedProjectId);
    els.projectsEmpty.hidden = state.projects.length > 0;
  }

  function renderItems() {
    const p = currentProject();
    const chain = openSections();
    buildList('item', els.noteList, state.selectedNoteId);
    els.itemActions.hidden = !p;
    els.back.hidden = !chain.length;
    const inside = chain.length > 0;
    els.folderTitle.textContent = inside ? chain[chain.length - 1].title : 'Notas';
    els.folderTitle.title = inside ? chain.map((s) => s.title).join(' › ') : '';
    els.folderTitle.classList.toggle('inside', inside);
    els.notesEmpty.hidden = !p || currentFolderItems().length > 0;
    els.notesEmpty.textContent = inside ? 'Sección vacía' : 'Crea una nota o una sección';
    paintCompareBar();
  }

  function render() {
    renderProjects();
    renderItems();
    renderEditor();
  }

  // Si la selección guardada ya no existe, se corrige.
  if (!currentProject()) state.selectedProjectId = state.projects[0] ? state.projects[0].id : null;
  if (!currentNote()) state.selectedNoteId = null;
  render();
})();
