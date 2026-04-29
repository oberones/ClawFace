import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  initSpeckitProject,
  inspectProjectFolder,
} = require("../electron/ipc/project-workbench.cjs");

async function createFixture() {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), "clawface-workbench-"));
  const homeDir = path.join(root, "home");
  const workspaceDir = path.join(homeDir, ".openclaw", "workspace");
  await fs.mkdir(workspaceDir, { recursive: true });
  return { root, homeDir, workspaceDir };
}

test("allows binding projects inside the default OpenClaw workspace", async (t) => {
  const fixture = await createFixture();
  t.after(() => fs.rm(fixture.root, { recursive: true, force: true }));
  const projectPath = path.join(fixture.workspaceDir, "inside-project");
  await fs.mkdir(projectPath, { recursive: true });

  const result = await inspectProjectFolder({ path: projectPath }, {
    homeDir: fixture.homeDir,
  });

  assert.equal(result.ok, true);
  assert.equal(result.openClawAccess.accessible, true);
  assert.equal(result.openClawAccess.insideWorkspace, true);
  assert.equal(result.openClawAccess.warning, null);
});

test("rejects binding projects outside OpenClaw roots", async (t) => {
  const fixture = await createFixture();
  t.after(() => fs.rm(fixture.root, { recursive: true, force: true }));
  const projectPath = path.join(fixture.root, "outside-project");
  await fs.mkdir(projectPath, { recursive: true });

  const result = await inspectProjectFolder({ path: projectPath }, {
    homeDir: fixture.homeDir,
  });

  assert.equal(result.ok, false);
  assert.equal(result.availability, "unreadable");
  assert.match(result.error, /OpenClaw cannot access/);
  assert.equal(result.openClawAccess.accessible, false);
  assert.equal(result.openClawAccess.outsideWorkspace, true);
});

test("warns while allowing projects outside the workspace when a file root covers them", async (t) => {
  const fixture = await createFixture();
  t.after(() => fs.rm(fixture.root, { recursive: true, force: true }));
  const projectPath = path.join(fixture.root, "external-root", "project");
  await fs.mkdir(projectPath, { recursive: true });
  await fs.mkdir(path.join(fixture.homeDir, ".openclaw"), { recursive: true });
  await fs.writeFile(
    path.join(fixture.homeDir, ".openclaw", "clawui-fs.json"),
    JSON.stringify({
      roots: [
        { label: "Workspace", path: fixture.workspaceDir },
        { label: "External", path: path.dirname(projectPath) },
      ],
    }),
    "utf8",
  );

  const result = await inspectProjectFolder({ path: projectPath }, {
    homeDir: fixture.homeDir,
  });

  assert.equal(result.ok, true);
  assert.equal(result.openClawAccess.accessible, true);
  assert.equal(result.openClawAccess.insideWorkspace, false);
  assert.equal(result.openClawAccess.outsideWorkspace, true);
  assert.equal(result.openClawAccess.matchedRoot.label, "External");
  assert.match(result.openClawAccess.warning, /outside OpenClaw workspace/);
  assert.deepEqual(result.warnings, [result.openClawAccess.warning]);
});

test("uses remote OpenClaw file roots when an fs server is configured", async (t) => {
  const fixture = await createFixture();
  t.after(() => fs.rm(fixture.root, { recursive: true, force: true }));
  const projectPath = path.join(fixture.root, "remote-root", "project");
  await fs.mkdir(projectPath, { recursive: true });
  const originalFetch = globalThis.fetch;
  const serverUrl = "http://openclaw.local";
  globalThis.fetch = async (url) => {
    assert.equal(url, `${serverUrl}/__claw/fs/roots`);
    return new Response(JSON.stringify({
      roots: [{ label: "Remote External", path: path.dirname(projectPath) }],
    }), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  t.after(() => {
    globalThis.fetch = originalFetch;
  });

  const result = await inspectProjectFolder({ path: projectPath }, {
    homeDir: fixture.homeDir,
    getFsServerUrl: () => serverUrl,
  });

  assert.equal(result.ok, true);
  assert.equal(result.openClawAccess.matchedRoot.label, "Remote External");
  assert.match(result.openClawAccess.warning, /outside OpenClaw workspace/);
});

test("runs Spec Kit init with fixed command args in the bound project", async (t) => {
  const fixture = await createFixture();
  t.after(() => fs.rm(fixture.root, { recursive: true, force: true }));
  const projectPath = path.join(fixture.workspaceDir, "init-project");
  await fs.mkdir(projectPath, { recursive: true });
  let captured = null;

  const result = await initSpeckitProject({ path: projectPath }, {
    homeDir: fixture.homeDir,
    execFile(command, args, options, callback) {
      captured = { command, args, options };
      callback(null, "initialized", "");
    },
  });

  assert.equal(result.ok, true);
  assert.equal(result.cwd, projectPath);
  assert.deepEqual(result.command, ["specify", "init", "--here", "--force", "--integration", "copilot"]);
  assert.equal(captured.command, "specify");
  assert.deepEqual(captured.args, ["init", "--here", "--force", "--integration", "copilot"]);
  assert.equal(captured.options.cwd, projectPath);
  assert.equal(captured.options.shell, false);
});

test("rejects Spec Kit init outside OpenClaw roots before spawning", async (t) => {
  const fixture = await createFixture();
  t.after(() => fs.rm(fixture.root, { recursive: true, force: true }));
  const projectPath = path.join(fixture.root, "blocked-init-project");
  await fs.mkdir(projectPath, { recursive: true });
  let spawned = false;

  const result = await initSpeckitProject({ path: projectPath }, {
    homeDir: fixture.homeDir,
    execFile(_command, _args, _options, callback) {
      spawned = true;
      callback(null, "", "");
    },
  });

  assert.equal(result.ok, false);
  assert.equal(spawned, false);
  assert.match(result.error, /OpenClaw cannot access/);
  assert.equal(result.exitCode, null);
});

test("normalizes Spec Kit init failures from missing executables and non-zero exits", async (t) => {
  const fixture = await createFixture();
  t.after(() => fs.rm(fixture.root, { recursive: true, force: true }));
  const projectPath = path.join(fixture.workspaceDir, "failing-init-project");
  await fs.mkdir(projectPath, { recursive: true });

  const missing = await initSpeckitProject({ path: projectPath }, {
    homeDir: fixture.homeDir,
    execFile(_command, _args, _options, callback) {
      const err = new Error("spawn specify ENOENT");
      err.code = "ENOENT";
      callback(err, "", "missing specify");
    },
  });

  assert.equal(missing.ok, false);
  assert.equal(missing.exitCode, null);
  assert.match(missing.error, /ENOENT/);
  assert.equal(missing.stderr, "missing specify");

  const nonZero = await initSpeckitProject({ path: projectPath }, {
    homeDir: fixture.homeDir,
    execFile(_command, _args, _options, callback) {
      const err = new Error("specify failed");
      err.code = 2;
      callback(err, "partial output", "bad init");
    },
  });

  assert.equal(nonZero.ok, false);
  assert.equal(nonZero.exitCode, 2);
  assert.equal(nonZero.stdout, "partial output");
  assert.equal(nonZero.stderr, "bad init");
});
