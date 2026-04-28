import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createTsModuleLoader } from "./helpers/load-ts-module.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { loadModule } = createTsModuleLoader();
const snapshot = loadModule(path.join(__dirname, "../src/lib/project-workbench-snapshot.ts"));

test("normalizes bounded project snapshots with bootstrap files and references", () => {
  const normalized = snapshot.normalizeProjectSnapshot({
    ok: true,
    projectPath: "/tmp/project",
    displayName: "project",
    capturedAt: 123,
    availability: "available",
    git: {
      isRepository: true,
      branch: "main",
      head: "abc",
      isDetached: false,
      dirty: false,
      changedCount: 0,
      untrackedCount: 0,
      remoteName: null,
      remoteUrl: null,
      warnings: [],
    },
    bootstrapFiles: [
      {
        path: "README.md",
        kind: "readme",
        title: "README",
        contentPreview: "A ".repeat(200),
        size: 600,
        truncated: true,
        mtime: 1,
      },
    ],
    speckit: {
      hasSpecifyDirectory: true,
      activeFeatureDirectory: null,
      constitutionPath: ".specify/memory/constitution.md",
      features: [],
      warnings: [],
    },
    references: [{ path: "vendor/other", kind: "nested-repository" }],
    limits: {
      maxFileBytes: 12000,
      maxArtifacts: 200,
      truncatedFiles: ["README.md"],
      artifactLimitReached: false,
    },
    warnings: [],
  });

  assert.equal(normalized.availability, "available");
  assert.equal(normalized.bootstrapFiles[0].truncated, true);
  assert.ok(normalized.bootstrapFiles[0].summary.length <= 220);
  assert.equal(normalized.references[0].kind, "nested-repository");
  assert.equal(snapshot.buildProjectContextSummary(normalized).some((item) => item.label === "References"), true);
});

test("normalizes missing and unreadable folder failures", () => {
  const normalized = snapshot.normalizeProjectSnapshot({
    ok: false,
    projectPath: "/tmp/missing",
    availability: "missing",
    error: "Folder not found",
  });

  assert.equal(normalized.availability, "missing");
  assert.deepEqual(normalized.warnings, ["Folder not found"]);
  assert.equal(snapshot.buildProjectContextSummary(normalized)[0].tone, "warning");
});

test("identifies heavy, generated, hidden, and allowed Speckit entries", () => {
  assert.equal(snapshot.shouldSkipProjectInspectionEntry("node_modules/react"), true);
  assert.equal(snapshot.shouldSkipProjectInspectionEntry(".git/config"), true);
  assert.equal(snapshot.shouldSkipProjectInspectionEntry("dist/assets"), true);
  assert.equal(snapshot.shouldSkipProjectInspectionEntry(".hidden/file"), true);
  assert.equal(snapshot.shouldSkipProjectInspectionEntry(".specify/feature.json"), false);
  assert.equal(snapshot.shouldSkipProjectInspectionEntry("docs/ARCHITECTURE.md"), false);
});
