import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createTsModuleLoader } from "./helpers/load-ts-module.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { loadModule } = createTsModuleLoader();
const git = loadModule(path.join(__dirname, "../src/lib/project-workbench-git.ts"));

test("normalizes branch, dirty counts, and GitHub remote state", () => {
  const state = git.normalizeGitState({
    isRepository: true,
    branch: "main",
    head: "abcdef1",
    isDetached: false,
    dirty: false,
    changedCount: 2,
    untrackedCount: 1,
    remoteName: "origin",
    remoteUrl: "https://github.com/owner/repo.git",
    warnings: [],
  });

  assert.equal(state.isRepository, true);
  assert.equal(state.branch, "main");
  assert.equal(state.dirty, true);
  assert.equal(state.changedCount, 2);
  assert.equal(state.untrackedCount, 1);
  assert.equal(state.githubRepository, "owner/repo");
});

test("normalizes detached, no-remote, and warning states", () => {
  const state = git.normalizeGitState({
    isRepository: true,
    branch: null,
    head: "abcdef1",
    isDetached: true,
    dirty: false,
    changedCount: 0,
    untrackedCount: 0,
    remoteName: null,
    remoteUrl: null,
    warnings: ["detached"],
  });

  assert.equal(state.branch, null);
  assert.equal(state.isDetached, true);
  assert.equal(state.dirty, false);
  assert.equal(state.githubRepository, null);
  assert.deepEqual(state.warnings, ["detached"]);
});

test("non-git folders produce recoverable non-repository state", () => {
  const state = git.normalizeGitState({
    isRepository: false,
    branch: "ignored",
    head: "ignored",
    isDetached: true,
    dirty: true,
    changedCount: 9,
    untrackedCount: 3,
    remoteName: "origin",
    remoteUrl: "git@github.com:owner/repo.git",
    warnings: ["not a repo"],
  });

  assert.equal(state.isRepository, false);
  assert.equal(state.branch, null);
  assert.equal(state.dirty, false);
  assert.equal(state.remoteUrl, null);
  assert.deepEqual(state.warnings, ["not a repo"]);
});
