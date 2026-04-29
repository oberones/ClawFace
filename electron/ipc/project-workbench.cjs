const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFile, execFileSync } = require("node:child_process");

const DEFAULT_MAX_FILE_BYTES = 12 * 1024;
const DEFAULT_MAX_ARTIFACTS = 200;
const SPECKIT_INIT_COMMAND = ["specify", "init", "--here", "--force", "--integration", "copilot"];
const SPECKIT_INIT_TIMEOUT_MS = 120000;
const SPECKIT_INIT_MAX_BUFFER = 1024 * 1024;
const HEAVY_ENTRY_NAMES = new Set([
  ".cache",
  ".git",
  ".next",
  ".turbo",
  "build",
  "coverage",
  "desktop-dist",
  "dist",
  "node_modules",
  "out",
  "target",
]);

const BOOTSTRAP_CANDIDATES = [
  { path: "AGENTS.md", kind: "agents" },
  { path: "README.md", kind: "readme" },
  { path: "readme.md", kind: "readme" },
  { path: "package.json", kind: "package" },
  { path: "Makefile", kind: "other" },
  { path: "docs/PRODUCT-BRIEF.md", kind: "docs" },
  { path: "docs/ARCHITECTURE.md", kind: "docs" },
  { path: "docs/MILESTONE-1.md", kind: "docs" },
  { path: "docs/IMPLEMENTATION-ROADMAP.md", kind: "docs" },
  { path: "docs/PHASE-1-TICKETS.md", kind: "docs" },
  { path: ".specify/memory/constitution.md", kind: "speckit" },
];

const SPECKIT_ARTIFACT_FILES = [
  { fileName: "spec.md", artifactType: "spec" },
  { fileName: "plan.md", artifactType: "plan" },
  { fileName: "tasks.md", artifactType: "tasks" },
  { fileName: "research.md", artifactType: "research" },
  { fileName: "data-model.md", artifactType: "data-model" },
  { fileName: "quickstart.md", artifactType: "quickstart" },
];

function normalizePathForDisplay(value) {
  return String(value || "").replace(/\\/g, "/");
}

function trimTrailingPathSeparators(value) {
  return String(value || "").trim().replace(/[\\/]+$/g, "");
}

function isInsideProject(rootPath, candidatePath) {
  const relative = path.relative(rootPath, candidatePath);
  return Boolean(relative) && !relative.startsWith("..") && !path.isAbsolute(relative);
}

function isPathInsideOrEqual(rootPath, candidatePath) {
  const root = path.resolve(rootPath);
  const candidate = path.resolve(candidatePath);
  if (root === candidate) {
    return true;
  }
  const relative = path.relative(root, candidate);
  return Boolean(relative) && !relative.startsWith("..") && !path.isAbsolute(relative);
}

function displayNameForPath(projectPath) {
  return path.basename(projectPath) || projectPath;
}

function resolveHomeDir(rawHomeDir) {
  const fromParam = trimTrailingPathSeparators(rawHomeDir);
  if (fromParam) {
    return fromParam;
  }
  const fromEnv = trimTrailingPathSeparators(process.env.HOME || process.env.USERPROFILE || process.env.HOMEPATH || "");
  if (fromEnv) {
    return fromEnv;
  }
  return trimTrailingPathSeparators(os.homedir());
}

function resolveWorkspaceDir(homeDir, rawWorkspaceDir) {
  const fromParam = trimTrailingPathSeparators(rawWorkspaceDir);
  if (fromParam) {
    return path.resolve(fromParam);
  }
  const fromEnv = trimTrailingPathSeparators(process.env.OPENCLAW_WORKSPACE_DIR || process.env.CLAW_WORKSPACE_DIR || "");
  if (fromEnv) {
    return path.resolve(fromEnv);
  }
  return homeDir ? path.join(homeDir, ".openclaw", "workspace") : null;
}

function normalizeOpenClawRoot(root) {
  if (!root || typeof root.path !== "string" || !root.path.trim()) {
    return null;
  }
  return {
    label: typeof root.label === "string" && root.label.trim()
      ? root.label.trim()
      : displayNameForPath(root.path),
    path: path.resolve(root.path),
  };
}

function defaultOpenClawRoots(workspaceDir) {
  return workspaceDir
    ? [{ label: "Workspace", path: workspaceDir }]
    : [];
}

function loadLocalOpenClawRoots(homeDir, workspaceDir) {
  const configPath = homeDir ? path.join(homeDir, ".openclaw", "clawui-fs.json") : "";
  if (configPath) {
    try {
      const parsed = JSON.parse(fs.readFileSync(configPath, "utf8"));
      if (Array.isArray(parsed?.roots)) {
        return parsed.roots
          .map((root) => normalizeOpenClawRoot(root))
          .filter(Boolean);
      }
    } catch {
      // fall back to the default workspace root
    }
  }
  return defaultOpenClawRoots(workspaceDir);
}

function normalizeFsServerUrl(options) {
  const rawUrl = typeof options?.getFsServerUrl === "function"
    ? options.getFsServerUrl()
    : options?.fsServerUrl;
  return typeof rawUrl === "string" ? rawUrl.trim().replace(/\/+$/g, "") : "";
}

function normalizeCommandOutput(value) {
  if (typeof value === "string") {
    return value;
  }
  if (Buffer.isBuffer(value)) {
    return value.toString("utf8");
  }
  return value == null ? "" : String(value);
}

async function loadRemoteOpenClawRoots(fsServerUrl) {
  if (typeof fetch !== "function") {
    throw new Error("Fetch is unavailable in the desktop runtime.");
  }
  const response = await fetch(`${fsServerUrl}/__claw/fs/roots`);
  if (!response.ok) {
    throw new Error(`OpenClaw roots request failed with HTTP ${response.status}.`);
  }
  const payload = await response.json();
  if (!Array.isArray(payload?.roots)) {
    throw new Error("OpenClaw roots response did not include a roots list.");
  }
  return payload.roots
    .map((root) => normalizeOpenClawRoot(root))
    .filter(Boolean);
}

async function loadOpenClawRoots(options) {
  const homeDir = resolveHomeDir(options?.homeDir);
  const workspaceDir = resolveWorkspaceDir(homeDir, options?.workspaceDir);
  const fsServerUrl = normalizeFsServerUrl(options);
  if (fsServerUrl) {
    return {
      workspaceDir,
      roots: await loadRemoteOpenClawRoots(fsServerUrl),
      source: "remote",
    };
  }
  return {
    workspaceDir,
    roots: loadLocalOpenClawRoots(homeDir, workspaceDir),
    source: "local",
  };
}

async function inspectOpenClawProjectAccess(projectPath, options) {
  let rootState;
  try {
    rootState = await loadOpenClawRoots(options);
  } catch (err) {
    const workspaceDir = resolveWorkspaceDir(resolveHomeDir(options?.homeDir), options?.workspaceDir);
    const message = err && err.message ? err.message : String(err);
    return {
      workspaceDir,
      roots: [],
      accessible: false,
      insideWorkspace: workspaceDir ? isPathInsideOrEqual(workspaceDir, projectPath) : false,
      outsideWorkspace: workspaceDir ? !isPathInsideOrEqual(workspaceDir, projectPath) : false,
      matchedRoot: null,
      warning: null,
      error: `Unable to verify OpenClaw file access: ${message}`,
    };
  }
  const { workspaceDir, roots } = rootState;
  const insideWorkspace = workspaceDir ? isPathInsideOrEqual(workspaceDir, projectPath) : false;
  const matchedRoot = roots.find((root) => isPathInsideOrEqual(root.path, projectPath)) ?? null;
  const accessible = Boolean(matchedRoot);
  const outsideWorkspace = workspaceDir ? !insideWorkspace : false;
  if (!accessible) {
    const workspaceHint = workspaceDir
      ? `Choose a folder under ${workspaceDir} or add this folder to OpenClaw file roots.`
      : "Add this folder to OpenClaw file roots.";
    return {
      workspaceDir,
      roots,
      accessible,
      insideWorkspace,
      outsideWorkspace,
      matchedRoot,
      warning: null,
      error: `OpenClaw cannot access ${projectPath}. ${workspaceHint}`,
    };
  }
  const warning = outsideWorkspace
    ? `This project is outside OpenClaw workspace but is allowed by OpenClaw file root "${matchedRoot.label}".`
    : null;
  return {
    workspaceDir,
    roots,
    accessible,
    insideWorkspace,
    outsideWorkspace,
    matchedRoot,
    warning,
    error: null,
  };
}

function normalizePositiveInteger(value, fallback, min, max) {
  const number = Number(value);
  if (!Number.isFinite(number)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, Math.floor(number)));
}

function shouldSkipProjectEntry(relativePath) {
  const normalized = normalizePathForDisplay(relativePath).replace(/^\/+|\/+$/g, "");
  if (!normalized) {
    return false;
  }
  const firstSegment = normalized.split("/")[0] || normalized;
  if (HEAVY_ENTRY_NAMES.has(firstSegment)) {
    return true;
  }
  return firstSegment.startsWith(".") && firstSegment !== ".specify";
}

async function selectProjectFolder(dialog, browserWindow) {
  if (!dialog || typeof dialog.showOpenDialog !== "function") {
    return {
      ok: false,
      error: "Desktop folder picker is unavailable.",
    };
  }
  try {
    const result = await dialog.showOpenDialog(browserWindow ?? undefined, {
      properties: ["openDirectory"],
      title: "Choose Project Folder",
      buttonLabel: "Bind Project",
    });
    if (result.canceled || !result.filePaths || result.filePaths.length === 0) {
      return { ok: false, cancelled: true };
    }
    const selectedPath = path.resolve(result.filePaths[0]);
    return {
      ok: true,
      path: selectedPath,
      displayName: displayNameForPath(selectedPath),
    };
  } catch (err) {
    return {
      ok: false,
      error: err && err.message ? err.message : String(err),
    };
  }
}

function readFilePreview(projectPath, relativePath, maxFileBytes) {
  const absolutePath = path.resolve(projectPath, relativePath);
  if (!isInsideProject(projectPath, absolutePath) && absolutePath !== projectPath) {
    return null;
  }
  let stat;
  try {
    stat = fs.statSync(absolutePath);
  } catch {
    return null;
  }
  if (!stat.isFile()) {
    return null;
  }
  const size = stat.size;
  const buffer = Buffer.alloc(Math.min(size, maxFileBytes));
  const fd = fs.openSync(absolutePath, "r");
  try {
    fs.readSync(fd, buffer, 0, buffer.length, 0);
  } finally {
    fs.closeSync(fd);
  }
  return {
    contentPreview: buffer.toString("utf8").replace(/\u0000/g, ""),
    size,
    truncated: size > maxFileBytes,
    mtime: stat.mtimeMs,
  };
}

function titleFromMarkdown(contentPreview, fallback) {
  const titleLine = contentPreview.split(/\r?\n/).find((line) => /^#\s+/.test(line.trim()));
  return titleLine ? titleLine.replace(/^#\s+/, "").trim() : fallback;
}

function inspectBootstrapFiles(projectPath, maxFileBytes) {
  const files = [];
  for (const candidate of BOOTSTRAP_CANDIDATES) {
    if (shouldSkipProjectEntry(candidate.path) && !candidate.path.startsWith(".specify/")) {
      continue;
    }
    const preview = readFilePreview(projectPath, candidate.path, maxFileBytes);
    if (!preview) {
      continue;
    }
    files.push({
      path: normalizePathForDisplay(candidate.path),
      kind: candidate.kind,
      title: titleFromMarkdown(preview.contentPreview, path.basename(candidate.path)),
      ...preview,
    });
  }
  return files;
}

function runGit(projectPath, args) {
  try {
    return execFileSync("git", args, {
      cwd: projectPath,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: 1800,
    }).trim();
  } catch {
    return null;
  }
}

function inspectGit(projectPath) {
  const isRepository = runGit(projectPath, ["rev-parse", "--is-inside-work-tree"]) === "true";
  if (!isRepository) {
    return {
      isRepository: false,
      branch: null,
      head: null,
      isDetached: false,
      dirty: false,
      changedCount: 0,
      untrackedCount: 0,
      remoteName: null,
      remoteUrl: null,
      warnings: ["Not a git repository."],
    };
  }
  const branchRaw = runGit(projectPath, ["branch", "--show-current"]);
  const head = runGit(projectPath, ["rev-parse", "--short", "HEAD"]);
  const statusLines = (runGit(projectPath, ["status", "--porcelain=v1"]) || "")
    .split(/\r?\n/)
    .filter(Boolean);
  const untrackedCount = statusLines.filter((line) => line.startsWith("??")).length;
  const changedCount = statusLines.length - untrackedCount;
  const remoteName = runGit(projectPath, ["remote"])?.split(/\r?\n/).find(Boolean) || null;
  const remoteUrl = remoteName ? runGit(projectPath, ["remote", "get-url", remoteName]) : null;
  const isDetached = !branchRaw;
  return {
    isRepository: true,
    branch: branchRaw || null,
    head: head || null,
    isDetached,
    dirty: statusLines.length > 0,
    changedCount,
    untrackedCount,
    remoteName,
    remoteUrl,
    warnings: isDetached ? ["Repository is in detached HEAD state."] : [],
  };
}

function readJsonFile(filePath) {
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

function detectArtifactTitle(projectPath, relativePath, maxFileBytes) {
  const preview = readFilePreview(projectPath, relativePath, maxFileBytes);
  if (!preview) {
    return { title: null, mtime: null, contentPreview: "" };
  }
  return {
    title: titleFromMarkdown(preview.contentPreview, path.basename(relativePath)),
    mtime: preview.mtime,
    contentPreview: preview.contentPreview,
  };
}

function pushArtifactFile(files, projectPath, featureDirectory, relativePath, artifactType, maxFileBytes) {
  const fullPath = path.join(projectPath, relativePath);
  const exists = fs.existsSync(fullPath);
  const metadata = exists
    ? detectArtifactTitle(projectPath, relativePath, maxFileBytes)
    : { title: null, mtime: null, contentPreview: "" };
  files.push({
    artifactType,
    path: normalizePathForDisplay(relativePath),
    exists,
    title: metadata.title,
    mtime: metadata.mtime,
    contentPreview: metadata.contentPreview,
  });
}

function inspectSpeckit(projectPath, maxArtifacts, maxFileBytes) {
  const specifyDir = path.join(projectPath, ".specify");
  const specsDir = path.join(projectPath, "specs");
  const hasSpecifyDirectory = fs.existsSync(specifyDir) && fs.statSync(specifyDir).isDirectory();
  const featureJson = hasSpecifyDirectory ? readJsonFile(path.join(specifyDir, "feature.json")) : null;
  const activeFeatureDirectory =
    featureJson && typeof featureJson.feature_directory === "string"
      ? normalizePathForDisplay(featureJson.feature_directory)
      : null;
  const constitutionPath = fs.existsSync(path.join(specifyDir, "memory", "constitution.md"))
    ? ".specify/memory/constitution.md"
    : null;
  const warnings = [];
  const features = [];
  if (!fs.existsSync(specsDir)) {
    return {
      hasSpecifyDirectory,
      activeFeatureDirectory,
      constitutionPath,
      features,
      warnings,
    };
  }
  let entries = [];
  try {
    entries = fs.readdirSync(specsDir, { withFileTypes: true });
  } catch (err) {
    warnings.push(`Unable to read specs directory: ${err && err.message ? err.message : String(err)}`);
    return {
      hasSpecifyDirectory,
      activeFeatureDirectory,
      constitutionPath,
      features,
      warnings,
    };
  }
  const featureDirs = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => `specs/${entry.name}`)
    .sort();
  for (const featureDirectory of featureDirs.slice(0, maxArtifacts)) {
    const files = [];
    for (const artifact of SPECKIT_ARTIFACT_FILES) {
      pushArtifactFile(
        files,
        projectPath,
        featureDirectory,
        `${featureDirectory}/${artifact.fileName}`,
        artifact.artifactType,
        maxFileBytes,
      );
    }
    const contractsDir = path.join(projectPath, featureDirectory, "contracts");
    if (fs.existsSync(contractsDir)) {
      pushArtifactFile(files, projectPath, featureDirectory, `${featureDirectory}/contracts`, "contract", maxFileBytes);
    }
    const checklistsDir = path.join(projectPath, featureDirectory, "checklists");
    if (fs.existsSync(checklistsDir)) {
      pushArtifactFile(files, projectPath, featureDirectory, `${featureDirectory}/checklists`, "checklist", maxFileBytes);
    }
    features.push({
      featureDirectory,
      files,
    });
  }
  if (featureDirs.length > maxArtifacts) {
    warnings.push(`Artifact limit reached: showing ${maxArtifacts} of ${featureDirs.length} feature directories.`);
  }
  return {
    hasSpecifyDirectory,
    activeFeatureDirectory,
    constitutionPath,
    features,
    warnings,
  };
}

function inspectReferences(projectPath) {
  const references = [];
  let entries = [];
  try {
    entries = fs.readdirSync(projectPath, { withFileTypes: true });
  } catch {
    return references;
  }
  for (const entry of entries) {
    const relativePath = entry.name;
    if (shouldSkipProjectEntry(relativePath)) {
      continue;
    }
    const fullPath = path.join(projectPath, entry.name);
    if (entry.isSymbolicLink()) {
      let target = null;
      try {
        target = fs.readlinkSync(fullPath);
      } catch {
        target = null;
      }
      references.push({ path: normalizePathForDisplay(relativePath), kind: "symlink", target });
      continue;
    }
    if (entry.isDirectory() && fs.existsSync(path.join(fullPath, ".git"))) {
      references.push({ path: normalizePathForDisplay(relativePath), kind: "nested-repository" });
    }
  }
  return references;
}

function createInitSpeckitResult(params) {
  return {
    ok: params.ok,
    projectPath: params.projectPath || "",
    cwd: params.cwd || params.projectPath || "",
    command: [...SPECKIT_INIT_COMMAND],
    exitCode: typeof params.exitCode === "number" ? params.exitCode : null,
    stdout: normalizeCommandOutput(params.stdout),
    stderr: normalizeCommandOutput(params.stderr),
    startedAt: params.startedAt,
    completedAt: params.completedAt,
    error: params.error || null,
  };
}

function runSpecKitInitCommand(projectPath, options) {
  const execFileImpl = typeof options?.execFile === "function" ? options.execFile : execFile;
  const startedAt = Date.now();
  return new Promise((resolve) => {
    try {
      execFileImpl(
        SPECKIT_INIT_COMMAND[0],
        SPECKIT_INIT_COMMAND.slice(1),
        {
          cwd: projectPath,
          encoding: "utf8",
          shell: false,
          timeout: SPECKIT_INIT_TIMEOUT_MS,
          maxBuffer: SPECKIT_INIT_MAX_BUFFER,
        },
        (err, stdout, stderr) => {
          const completedAt = Date.now();
          const exitCode = typeof err?.code === "number" ? err.code : err ? null : 0;
          resolve(createInitSpeckitResult({
            ok: !err && exitCode === 0,
            projectPath,
            cwd: projectPath,
            exitCode,
            stdout,
            stderr,
            startedAt,
            completedAt,
            error: err ? (err.message || String(err)) : null,
          }));
        },
      );
    } catch (err) {
      resolve(createInitSpeckitResult({
        ok: false,
        projectPath,
        cwd: projectPath,
        exitCode: null,
        stdout: "",
        stderr: "",
        startedAt,
        completedAt: Date.now(),
        error: err && err.message ? err.message : String(err),
      }));
    }
  });
}

async function initSpeckitProject(payload, options = {}) {
  const requestedPath = typeof payload?.path === "string" ? payload.path.trim() : "";
  const projectPath = requestedPath ? path.resolve(requestedPath) : "";
  const startedAt = Date.now();
  if (!projectPath) {
    return createInitSpeckitResult({
      ok: false,
      projectPath: "",
      cwd: "",
      exitCode: null,
      stdout: "",
      stderr: "",
      startedAt,
      completedAt: Date.now(),
      error: "No project path was provided.",
    });
  }
  let stat;
  try {
    stat = fs.statSync(projectPath);
  } catch {
    return createInitSpeckitResult({
      ok: false,
      projectPath,
      cwd: projectPath,
      exitCode: null,
      stdout: "",
      stderr: "",
      startedAt,
      completedAt: Date.now(),
      error: "Project folder is missing.",
    });
  }
  if (!stat.isDirectory()) {
    return createInitSpeckitResult({
      ok: false,
      projectPath,
      cwd: projectPath,
      exitCode: null,
      stdout: "",
      stderr: "",
      startedAt,
      completedAt: Date.now(),
      error: "Selected path is not a directory.",
    });
  }
  try {
    fs.accessSync(projectPath, fs.constants.R_OK | fs.constants.W_OK);
  } catch {
    return createInitSpeckitResult({
      ok: false,
      projectPath,
      cwd: projectPath,
      exitCode: null,
      stdout: "",
      stderr: "",
      startedAt,
      completedAt: Date.now(),
      error: "Project folder is not readable and writable.",
    });
  }
  const openClawAccess = await inspectOpenClawProjectAccess(projectPath, options);
  if (!openClawAccess.accessible) {
    return createInitSpeckitResult({
      ok: false,
      projectPath,
      cwd: projectPath,
      exitCode: null,
      stdout: "",
      stderr: "",
      startedAt,
      completedAt: Date.now(),
      error: openClawAccess.error || "OpenClaw cannot access this project folder.",
    });
  }
  return runSpecKitInitCommand(projectPath, options);
}

async function inspectProjectFolder(payload, options = {}) {
  const requestedPath = typeof payload?.path === "string" ? payload.path.trim() : "";
  const projectPath = requestedPath ? path.resolve(requestedPath) : "";
  const maxFileBytes = normalizePositiveInteger(payload?.maxFileBytes, DEFAULT_MAX_FILE_BYTES, 1024, 128 * 1024);
  const maxArtifacts = normalizePositiveInteger(payload?.maxArtifacts, DEFAULT_MAX_ARTIFACTS, 1, 500);
  if (!projectPath) {
    return {
      ok: false,
      projectPath: "",
      availability: "unknown",
      error: "No project path was provided.",
    };
  }
  let stat;
  try {
    stat = fs.statSync(projectPath);
  } catch {
    return {
      ok: false,
      projectPath,
      availability: "missing",
      error: "Project folder is missing.",
    };
  }
  if (!stat.isDirectory()) {
    return {
      ok: false,
      projectPath,
      availability: "unreadable",
      error: "Selected path is not a directory.",
    };
  }
  try {
    fs.accessSync(projectPath, fs.constants.R_OK);
  } catch {
    return {
      ok: false,
      projectPath,
      availability: "unreadable",
      error: "Project folder is not readable.",
    };
  }
  const openClawAccess = await inspectOpenClawProjectAccess(projectPath, options);
  if (!openClawAccess.accessible) {
    return {
      ok: false,
      projectPath,
      availability: "unreadable",
      error: openClawAccess.error || "OpenClaw cannot access this project folder.",
      openClawAccess,
    };
  }
  const bootstrapFiles = inspectBootstrapFiles(projectPath, maxFileBytes);
  const speckit = inspectSpeckit(projectPath, maxArtifacts, maxFileBytes);
  return {
    ok: true,
    projectPath,
    displayName: displayNameForPath(projectPath),
    capturedAt: Date.now(),
    availability: "available",
    git: inspectGit(projectPath),
    bootstrapFiles,
    speckit,
    references: inspectReferences(projectPath),
    openClawAccess,
    limits: {
      maxFileBytes,
      maxArtifacts,
      truncatedFiles: bootstrapFiles.filter((file) => file.truncated).map((file) => file.path),
      artifactLimitReached: speckit.features.length >= maxArtifacts && speckit.warnings.length > 0,
    },
    warnings: [openClawAccess.warning].filter(Boolean),
  };
}

function createProjectWorkbenchHandlers(params) {
  const dialog = params && params.dialog;
  const BrowserWindow = params && params.BrowserWindow;
  const homeDir = params && params.homeDir;
  const workspaceDir = params && params.workspaceDir;
  const getFsServerUrl = params && params.getFsServerUrl;
  return {
    selectProjectFolder(event) {
      const window = event && BrowserWindow && typeof BrowserWindow.fromWebContents === "function"
        ? BrowserWindow.fromWebContents(event.sender)
        : null;
      return selectProjectFolder(dialog, window);
    },
    inspectProjectFolder(_event, payload) {
      return inspectProjectFolder(payload, {
        homeDir,
        workspaceDir,
        getFsServerUrl,
      });
    },
    initSpeckitProject(_event, payload) {
      return initSpeckitProject(payload, {
        homeDir,
        workspaceDir,
        getFsServerUrl,
      });
    },
  };
}

module.exports = {
  createProjectWorkbenchHandlers,
  initSpeckitProject,
  inspectOpenClawProjectAccess,
  inspectProjectFolder,
  selectProjectFolder,
};
