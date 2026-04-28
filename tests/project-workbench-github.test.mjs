import assert from "node:assert/strict";
import test from "node:test";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createTsModuleLoader } from "./helpers/load-ts-module.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { loadModule } = createTsModuleLoader();
const github = loadModule(path.join(__dirname, "../src/lib/project-workbench-github.ts"));

test("normalizes supported GitHub remote URL formats", () => {
  assert.equal(
    github.normalizeGitHubRepositoryFromRemote("https://github.com/owner/repo.git"),
    "owner/repo",
  );
  assert.equal(
    github.normalizeGitHubRepositoryFromRemote("git@github.com:owner/repo.git"),
    "owner/repo",
  );
  assert.equal(
    github.normalizeGitHubRepositoryFromRemote("ssh://git@github.com/owner/repo.git"),
    "owner/repo",
  );
});

test("rejects non-GitHub and malformed remote URLs", () => {
  assert.equal(github.normalizeGitHubRepositoryFromRemote("https://example.com/owner/repo.git"), null);
  assert.equal(github.normalizeGitHubRepositoryFromRemote("not a url"), null);
  assert.equal(github.normalizeGitHubRepositoryFromRemote(null), null);
});

test("builds read-only linkage and gates remote write actions", () => {
  const linkage = github.buildGitHubLinkage("git@github.com:owner/repo.git");
  assert.equal(linkage.repository, "owner/repo");
  assert.equal(linkage.readOnlyAvailable, true);
  assert.equal(linkage.requiresAuthentication, true);
  assert.equal(github.requiresRemoteWriteConfirmation("pull-request", false), true);
  assert.equal(github.requiresRemoteWriteConfirmation("pull-request", true), false);
  assert.equal(github.requiresRemoteWriteConfirmation("local-refresh", false), false);
});
