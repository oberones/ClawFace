import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createTsModuleLoader } from "./helpers/load-ts-module.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { loadModule } = createTsModuleLoader();
const runs = loadModule(path.join(__dirname, "../src/lib/project-workbench-runs.ts"));

test("creates and transitions assisted run states", () => {
  const run = runs.createAssistedRun({
    id: "run-1",
    sessionKey: "session:a",
    projectPath: "/tmp/project",
    workItemId: "task-1",
    goal: "Implement task",
  });
  assert.equal(run.state, "queued");
  assert.equal(run.writeScope, "bound-project");
  assert.equal(runs.canMarkAssistedRunComplete(run), false);

  const waiting = runs.transitionAssistedRun(run, {
    state: "waiting-approval",
    confirmationRequests: [
      {
        id: "confirm-1",
        reason: "Remote write requested",
        actionLabel: "Open pull request",
        requiredFor: "remote-write",
      },
    ],
  });
  assert.equal(waiting.state, "waiting-approval");
  assert.equal(waiting.confirmationRequests.length, 1);

  const passed = runs.transitionAssistedRun(waiting, {
    state: "succeeded",
    validationResult: runs.createValidationResult({ status: "passed" }),
  });
  assert.equal(runs.canMarkAssistedRunComplete(passed), true);
});

test("selects validation source by user override, task, spec, guidance, then none", () => {
  assert.equal(runs.selectValidationSource({ userOverrideCommands: ["npm test"] }).source, "user-override");
  assert.equal(runs.selectValidationSource({ taskCommands: ["make test-unit"] }).source, "task");
  assert.equal(runs.selectValidationSource({ specCommands: ["make typecheck"] }).source, "spec");
  assert.equal(runs.selectValidationSource({ projectGuidanceCommands: ["make build"] }).source, "project-guidance");
  const none = runs.selectValidationSource({});
  assert.equal(none.source, "none");
  assert.deepEqual(none.commands, []);
});
