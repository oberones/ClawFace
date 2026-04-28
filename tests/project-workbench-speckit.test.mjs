import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createTsModuleLoader } from "./helpers/load-ts-module.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { loadModule } = createTsModuleLoader();
const speckit = loadModule(path.join(__dirname, "../src/lib/project-workbench-speckit.ts"));

test("discovers and categorizes Speckit artifacts from raw feature data", () => {
  const state = speckit.normalizeSpeckitProjectState({
    hasSpecifyDirectory: true,
    activeFeatureDirectory: "specs/007-project-workbench",
    constitutionPath: ".specify/memory/constitution.md",
    features: [
      {
        featureDirectory: "specs/007-project-workbench",
        files: [
          {
            artifactType: "spec",
            path: "specs/007-project-workbench/spec.md",
            exists: true,
            title: "Project Workbench",
            mtime: 1,
            contentPreview: "# Feature Specification: Project Workbench",
          },
          {
            artifactType: "tasks",
            path: "specs/007-project-workbench/tasks.md",
            exists: true,
            title: "Tasks",
            mtime: 2,
            contentPreview: "- [ ] T001 [US1] Do thing\n- [x] T002 [US1] Done thing",
          },
          {
            artifactType: "unknown",
            path: "ignored",
            exists: true,
            title: null,
            mtime: null,
          },
        ],
      },
    ],
    warnings: [],
  });

  assert.equal(state.hasSpecifyDirectory, true);
  assert.equal(state.artifacts.length, 2);
  assert.equal(state.artifacts[0].featureLabel, "project workbench");
  const tasksArtifact = state.artifacts.find((item) => item.artifactType === "tasks");
  assert.equal(tasksArtifact.taskRefs.length, 2);
  assert.equal(tasksArtifact.taskRefs[0].status, "todo");
  assert.equal(tasksArtifact.taskRefs[1].status, "done");
});

test("parses todo, in-progress, done, blocked, and malformed task rows", () => {
  const refs = speckit.parseSpeckitTaskRefs(
    [
      "- [ ] T001 [US1] Todo row",
      "- [~] T002 [US1] In progress row",
      "- [x] T003 [US1] Done row",
      "- [ ] T004 [US1] Blocked by dependency",
      "- [ ] malformed but useful",
      "plain text",
    ].join("\n"),
    "artifact:tasks",
  );

  assert.equal(refs.length, 5);
  assert.deepEqual(refs.map((item) => item.status), [
    "todo",
    "in-progress",
    "done",
    "blocked",
    "todo",
  ]);
  assert.equal(refs[4].id, "artifact:tasks:L5");
});

test("missing Speckit state is actionable instead of erroneous", () => {
  const state = speckit.normalizeSpeckitProjectState(null);
  assert.equal(state.hasSpecifyDirectory, false);
  assert.deepEqual(state.artifacts, []);
  assert.deepEqual(state.warnings, []);
});
