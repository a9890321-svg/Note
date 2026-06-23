(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.NotesApp = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  const STORAGE_KEY = "codex-notes-app-state-v1";

  function nowIso() {
    return new Date().toISOString();
  }

  function createId() {
    if (typeof crypto !== "undefined" && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return "note-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2);
  }

  function createNote(fields) {
    const timestamp = fields && fields.createdAt ? fields.createdAt : nowIso();
    return {
      id: fields && fields.id ? fields.id : createId(),
      title: fields && fields.title ? fields.title : "未命名筆記",
      content: fields && fields.content ? fields.content : "",
      createdAt: timestamp,
      updatedAt: fields && fields.updatedAt ? fields.updatedAt : timestamp,
    };
  }

  function createDefaultState() {
    const note = createNote({
      title: "歡迎使用筆記本",
      content: "左邊選擇筆記，右邊編輯內容。所有變更會自動儲存在瀏覽器中。",
    });
    return {
      notes: [note],
      selectedId: note.id,
      searchQuery: "",
    };
  }

  function normalizeState(value) {
    if (!value || !Array.isArray(value.notes)) {
      return createDefaultState();
    }

    const notes = value.notes
      .filter(function (note) {
        return note && typeof note.id === "string";
      })
      .map(function (note) {
        return createNote({
          id: note.id,
          title: typeof note.title === "string" && note.title.trim() ? note.title : "未命名筆記",
          content: typeof note.content === "string" ? note.content : "",
          createdAt: note.createdAt,
          updatedAt: note.updatedAt,
        });
      })
      .sort(function (a, b) {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });

    if (notes.length === 0) {
      return { notes: [], selectedId: null, searchQuery: "" };
    }

    return {
      notes: notes,
      selectedId: notes.some(function (note) { return note.id === value.selectedId; }) ? value.selectedId : notes[0].id,
      searchQuery: typeof value.searchQuery === "string" ? value.searchQuery : "",
    };
  }

  function loadState(storage) {
    if (!storage) {
      return createDefaultState();
    }

    try {
      const stored = storage.getItem(STORAGE_KEY);
      return stored ? normalizeState(JSON.parse(stored)) : createDefaultState();
    } catch (error) {
      return createDefaultState();
    }
  }

  function saveState(storage, state) {
    if (!storage) {
      return;
    }
    storage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function getSelectedNote(state) {
    return state.notes.find(function (note) {
      return note.id === state.selectedId;
    }) || null;
  }

  function addNote(state, fields) {
    const note = createNote(fields || {});
    return {
      notes: [note].concat(state.notes),
      selectedId: note.id,
      searchQuery: "",
    };
  }

  function updateNote(state, id, updates) {
    const nextNotes = state.notes.map(function (note) {
      if (note.id !== id) {
        return note;
      }
      return Object.assign({}, note, updates, { updatedAt: nowIso() });
    });

    return Object.assign({}, state, {
      notes: nextNotes.sort(function (a, b) {
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      }),
    });
  }

  function deleteNote(state, id) {
    const notes = state.notes.filter(function (note) {
      return note.id !== id;
    });

    return {
      notes: notes,
      selectedId: notes.length ? notes[0].id : null,
      searchQuery: state.searchQuery,
    };
  }

  function filterNotes(notes, query) {
    const normalized = query.trim().toLowerCase();
    if (!normalized) {
      return notes;
    }
    return notes.filter(function (note) {
      return (
        note.title.toLowerCase().includes(normalized) ||
        note.content.toLowerCase().includes(normalized)
      );
    });
  }

  function formatDate(value) {
    if (!value) {
      return "";
    }
    return new Intl.DateTimeFormat("zh-TW", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(value));
  }

  function notePreview(note) {
    const text = note.content.trim().replace(/\s+/g, " ");
    return text || "沒有內容";
  }

  function initApp(rootElement, options) {
    if (!rootElement) {
      throw new Error("Missing app root element.");
    }

    const storage = options && options.storage ? options.storage : window.localStorage;
    let state = loadState(storage);

    const elements = {
      list: rootElement.querySelector("[data-note-list]"),
      count: rootElement.querySelector("[data-note-count]"),
      search: rootElement.querySelector("[data-search]"),
      editor: rootElement.querySelector("[data-editor]"),
      empty: rootElement.querySelector("[data-empty-state]"),
      title: rootElement.querySelector("[data-title]"),
      content: rootElement.querySelector("[data-content]"),
      saveStatus: rootElement.querySelector("[data-save-status]"),
      updatedAt: rootElement.querySelector("[data-updated-at]"),
      deleteButton: rootElement.querySelector('[data-action="delete"]'),
    };

    function persist() {
      saveState(storage, state);
      elements.saveStatus.textContent = "已儲存";
    }

    function renderList() {
      const filtered = filterNotes(state.notes, state.searchQuery);
      elements.list.innerHTML = "";
      elements.count.textContent = state.notes.length + " 則筆記";

      filtered.forEach(function (note) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "note-item" + (note.id === state.selectedId ? " is-active" : "");
        button.dataset.id = note.id;

        const row = document.createElement("span");
        row.className = "note-title-row";

        const title = document.createElement("span");
        title.className = "note-title";
        title.textContent = note.title || "未命名筆記";

        const date = document.createElement("span");
        date.className = "note-date";
        date.textContent = formatDate(note.updatedAt);

        const preview = document.createElement("span");
        preview.className = "note-preview";
        preview.textContent = notePreview(note);

        row.append(title, date);
        button.append(row, preview);
        elements.list.append(button);
      });

      if (filtered.length === 0) {
        const empty = document.createElement("p");
        empty.className = "note-preview";
        empty.textContent = "找不到符合搜尋的筆記";
        elements.list.append(empty);
      }
    }

    function renderEditor() {
      const selected = getSelectedNote(state);
      const hasSelected = Boolean(selected);
      elements.editor.hidden = !hasSelected;
      elements.empty.hidden = hasSelected;
      elements.deleteButton.disabled = !hasSelected;

      if (!selected) {
        elements.title.value = "";
        elements.content.value = "";
        elements.updatedAt.textContent = "";
        return;
      }

      elements.title.value = selected.title;
      elements.content.value = selected.content;
      elements.updatedAt.textContent = "更新於 " + formatDate(selected.updatedAt);
    }

    function render() {
      elements.search.value = state.searchQuery;
      renderList();
      renderEditor();
    }

    function createBlankNote() {
      state = addNote(state, { title: "未命名筆記" });
      persist();
      render();
      elements.title.focus();
      elements.title.select();
    }

    rootElement.addEventListener("click", function (event) {
      const newButton = event.target.closest('[data-action="new"], [data-action="new-empty"]');
      if (newButton) {
        createBlankNote();
        return;
      }

      const deleteButton = event.target.closest('[data-action="delete"]');
      if (deleteButton && state.selectedId) {
        state = deleteNote(state, state.selectedId);
        persist();
        render();
        return;
      }

      const noteButton = event.target.closest(".note-item");
      if (noteButton && noteButton.dataset.id) {
        state = Object.assign({}, state, { selectedId: noteButton.dataset.id });
        persist();
        render();
      }
    });

    elements.search.addEventListener("input", function () {
      state = Object.assign({}, state, { searchQuery: elements.search.value });
      renderList();
    });

    elements.title.addEventListener("input", function () {
      if (!state.selectedId) {
        return;
      }
      const title = elements.title.value.trim() || "未命名筆記";
      elements.saveStatus.textContent = "儲存中...";
      state = updateNote(state, state.selectedId, { title: title });
      persist();
      renderList();
      elements.updatedAt.textContent = "更新於 " + formatDate(getSelectedNote(state).updatedAt);
    });

    elements.content.addEventListener("input", function () {
      if (!state.selectedId) {
        return;
      }
      elements.saveStatus.textContent = "儲存中...";
      state = updateNote(state, state.selectedId, { content: elements.content.value });
      persist();
      renderList();
      elements.updatedAt.textContent = "更新於 " + formatDate(getSelectedNote(state).updatedAt);
    });

    render();

    return {
      getState: function () {
        return JSON.parse(JSON.stringify(state));
      },
      createBlankNote: createBlankNote,
    };
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    createDefaultState: createDefaultState,
    createNote: createNote,
    normalizeState: normalizeState,
    loadState: loadState,
    saveState: saveState,
    getSelectedNote: getSelectedNote,
    addNote: addNote,
    updateNote: updateNote,
    deleteNote: deleteNote,
    filterNotes: filterNotes,
    initApp: initApp,
  };
});
