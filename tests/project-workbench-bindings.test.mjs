import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createTsModuleLoader } from "./helpers/load-ts-module.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { loadModule } = createTsModuleLoader();
const bindings = loadModule(path.join(__dirname, "../src/lib/project-workbench-bindings.ts"));

function createStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(key) {
      return map.has(key) ? map.get(key) : null;
    },
    setItem(key, value) {
      map.set(key, value);
    },
    dump() {
      return Object.fromEntries(map.entries());
    },
  };
}

test("normalizes valid multi-session binding records and ignores malformed rows", () => {
  const normalized = bindings.normalizeProjectWorkbenchBindings({
    version: 1,
    bindingsBySessionKey: {
      "session:a": {
        sessionKey: "session:a",
        projectPath: "/tmp/alpha",
        displayName: "Alpha",
        createdAt: 10,
        updatedAt: 20,
        lastRefreshAt: 30,
        availability: "available",
      },
      "session:b": {
        sessionKey: "session:b",
        projectPath: "/tmp/beta",
        displayName: "",
        createdAt: 11,
        updatedAt: 21,
        activeWorkItemId: "specs/001",
      },
      mismatch: {
        sessionKey: "other",
        projectPath: "/tmp/wrong",
      },
      missingPath: {
        sessionKey: "missingPath",
      },
    },
  });

  assert.equal(normalized.version, 1);
  assert.deepEqual(Object.keys(normalized.bindingsBySessionKey).sort(), ["session:a", "session:b"]);
  assert.equal(normalized.bindingsBySessionKey["session:a"].availability, "available");
  assert.equal(normalized.bindingsBySessionKey["session:b"].displayName, "beta");
  assert.equal(normalized.bindingsBySessionKey["session:b"].activeWorkItemId, "specs/001");
});

test("load helper tolerates missing storage and malformed JSON", () => {
  assert.deepEqual(bindings.loadProjectWorkbenchBindings(null), {
    version: 1,
    bindingsBySessionKey: {},
  });

  const storage = createStorage({
    [bindings.PROJECT_WORKBENCH_STORAGE_KEY]: "{not-json",
  });
  assert.deepEqual(bindings.loadProjectWorkbenchBindings(storage), {
    version: 1,
    bindingsBySessionKey: {},
  });
});

test("upserts, persists, selects active work, and removes one session binding", () => {
  const storage = createStorage();
  const first = bindings.upsertProjectBinding(bindings.loadProjectWorkbenchBindings(storage), {
    sessionKey: "session:a",
    projectPath: "/tmp/alpha",
    displayName: "Alpha",
    availability: "available",
  });
  const second = bindings.upsertProjectBinding(first, {
    sessionKey: "session:b",
    projectPath: "/tmp/beta",
    displayName: "Beta",
  });
  const withActive = bindings.setProjectBindingActiveWorkItem(second, "session:a", "artifact:task");
  bindings.saveProjectWorkbenchBindings(withActive, storage);

  const loaded = bindings.loadProjectWorkbenchBindings(storage);
  assert.equal(bindings.getProjectBindingForSession("session:a", loaded).activeWorkItemId, "artifact:task");
  assert.equal(bindings.getProjectBindingForSession("session:b", loaded).displayName, "Beta");

  const removed = bindings.removeProjectBinding(loaded, "session:a");
  assert.equal(bindings.getProjectBindingForSession("session:a", removed), null);
  assert.equal(bindings.getProjectBindingForSession("session:b", removed).projectPath, "/tmp/beta");
});
