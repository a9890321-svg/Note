const assert = require("node:assert/strict");
const NotesApp = require("./app.js");

function createMemoryStorage(initialValue) {
  const data = new Map();
  if (initialValue !== undefined) {
    data.set(NotesApp.STORAGE_KEY, initialValue);
  }
  return {
    getItem(key) {
      return data.has(key) ? data.get(key) : null;
    },
    setItem(key, value) {
      data.set(key, value);
    },
  };
}

function test(name, fn) {
  try {
    fn();
    console.log("PASS " + name);
  } catch (error) {
    console.error("FAIL " + name);
    throw error;
  }
}

test("creates a default note and selects it", function () {
  const state = NotesApp.createDefaultState();
  assert.equal(state.notes.length, 1);
  assert.equal(state.selectedId, state.notes[0].id);
  assert.equal(state.notes[0].title, "歡迎使用筆記本");
});

test("loads saved state from storage", function () {
  const saved = {
    notes: [
      {
        id: "a",
        title: "測試筆記",
        content: "內容",
        createdAt: "2026-01-01T00:00:00.000Z",
        updatedAt: "2026-01-01T00:00:00.000Z",
      },
    ],
    selectedId: "a",
    searchQuery: "測試",
  };
  const state = NotesApp.loadState(createMemoryStorage(JSON.stringify(saved)));
  assert.equal(state.notes[0].id, "a");
  assert.equal(state.selectedId, "a");
  assert.equal(state.searchQuery, "測試");
});

test("falls back to default state when storage is invalid", function () {
  const state = NotesApp.loadState(createMemoryStorage("{broken"));
  assert.equal(state.notes.length, 1);
  assert.equal(state.selectedId, state.notes[0].id);
});

test("adds a new note at the top and selects it", function () {
  const state = NotesApp.createDefaultState();
  const next = NotesApp.addNote(state, { id: "new", title: "新筆記" });
  assert.equal(next.notes[0].id, "new");
  assert.equal(next.selectedId, "new");
  assert.equal(next.searchQuery, "");
});

test("updates the selected note without changing other notes", function () {
  const state = {
    notes: [
      NotesApp.createNote({ id: "a", title: "A", content: "", updatedAt: "2026-01-01T00:00:00.000Z" }),
      NotesApp.createNote({ id: "b", title: "B", content: "", updatedAt: "2026-01-01T00:00:00.000Z" }),
    ],
    selectedId: "b",
    searchQuery: "",
  };
  const next = NotesApp.updateNote(state, "b", { content: "changed" });
  assert.equal(NotesApp.getSelectedNote(next).content, "changed");
  assert.equal(next.notes.find((note) => note.id === "a").content, "");
});

test("deletes a note and selects the remaining first note", function () {
  const state = {
    notes: [
      NotesApp.createNote({ id: "a", title: "A" }),
      NotesApp.createNote({ id: "b", title: "B" }),
    ],
    selectedId: "a",
    searchQuery: "keep",
  };
  const next = NotesApp.deleteNote(state, "a");
  assert.equal(next.notes.length, 1);
  assert.equal(next.selectedId, "b");
  assert.equal(next.searchQuery, "keep");
});

test("searches title and content case-insensitively", function () {
  const notes = [
    NotesApp.createNote({ id: "a", title: "Alpha", content: "first" }),
    NotesApp.createNote({ id: "b", title: "Beta", content: "Project Roadmap" }),
  ];
  assert.deepEqual(NotesApp.filterNotes(notes, "alpha").map((note) => note.id), ["a"]);
  assert.deepEqual(NotesApp.filterNotes(notes, "road").map((note) => note.id), ["b"]);
});

test("saveState writes JSON to storage", function () {
  const storage = createMemoryStorage();
  const state = NotesApp.addNote(NotesApp.createDefaultState(), { id: "saved", title: "Saved" });
  NotesApp.saveState(storage, state);
  const parsed = JSON.parse(storage.getItem(NotesApp.STORAGE_KEY));
  assert.equal(parsed.selectedId, "saved");
});
