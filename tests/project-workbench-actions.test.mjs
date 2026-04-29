import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createTsModuleLoader } from "./helpers/load-ts-module.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { loadModule } = createTsModuleLoader();
const actions = loadModule(path.join(__dirname, "../src/lib/project-workbench-actions.ts"));

function artifact(overrides = {}) {
  return {
    id: "feature:spec:path",
    featureDirectory: "specs/001-demo",
    featureLabel: "demo",
    artifactType: "spec",
    path: "specs/001-demo/spec.md",
    exists: true,
    readiness: "ready",
    title: "Demo",
    updatedAt: 1,
    taskRefs: [],
    ...overrides,
  };
}

test("recommends spec-first flow for non-trivial work and keeps quick fixes lighter", () => {
  const nonTrivial = actions.buildGuidedWorkbenchActions({
    connected: true,
    status: "ready",
    projectPath: "/tmp/project",
    artifacts: [],
    activeWorkItemId: null,
    speckitInitialized: false,
    initAvailable: true,
    requestText: "Build a new workflow integration",
  });
  assert.equal(nonTrivial[0].id, "init");
  assert.equal(nonTrivial.find((item) => item.id === "init").recommended, true);
  assert.equal(nonTrivial.find((item) => item.id === "specify").recommended, true);

  const quickFix = actions.buildGuidedWorkbenchActions({
    connected: true,
    status: "ready",
    projectPath: "/tmp/project",
    artifacts: [],
    activeWorkItemId: null,
    speckitInitialized: false,
    initAvailable: true,
    requestText: "Fix a typo",
  });
  assert.equal(quickFix.find((item) => item.id === "specify").recommended, false);
  assert.equal(actions.classifyDevelopmentRequest("Fix a typo"), "quick-fix");
});

test("disconnected OpenClaw state disables chat-driven guided actions", () => {
  const result = actions.buildGuidedWorkbenchActions({
    connected: false,
    status: "ready",
    projectPath: "/tmp/project",
    artifacts: [artifact()],
    activeWorkItemId: null,
    speckitInitialized: false,
    initAvailable: true,
  });

  assert.equal(result.find((item) => item.id === "init").enabled, true);
  assert.equal(result.find((item) => item.id === "specify").enabled, false);
  assert.match(result.find((item) => item.id === "specify").disabledReason, /Connect to OpenClaw/);
});

test("disables init after Spec Kit is initialized", () => {
  const result = actions.buildGuidedWorkbenchActions({
    connected: true,
    status: "ready",
    projectPath: "/tmp/project",
    artifacts: [artifact()],
    activeWorkItemId: null,
    speckitInitialized: true,
    initAvailable: true,
  });

  const init = result.find((item) => item.id === "init");
  assert.equal(init.enabled, false);
  assert.equal(init.recommended, false);
  assert.match(init.disabledReason, /already initialized/);
});

test("guided action prompt names project and active artifact", () => {
  const activeArtifact = artifact();
  const intent = actions.buildGuidedActionIntent({
    actionId: "plan",
    projectPath: "/tmp/project",
    snapshot: {
      projectPath: "/tmp/project",
      displayName: "project",
      capturedAt: 1,
      availability: "available",
      git: null,
      bootstrapFiles: [],
      speckit: {
        hasSpecifyDirectory: true,
        activeFeatureDirectory: null,
        constitutionPath: null,
        artifacts: [activeArtifact],
        warnings: [],
      },
      references: [],
      limits: {
        maxFileBytes: 1,
        maxArtifacts: 1,
        truncatedFiles: [],
        artifactLimitReached: false,
      },
      warnings: [],
    },
    activeWorkItem: activeArtifact,
  });

  assert.match(intent.prompt, /Project: \/tmp\/project/);
  assert.match(intent.prompt, /spec: specs\/001-demo\/spec.md/);
});
