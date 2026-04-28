import type {
  RawSpeckitProjectState,
  SpeckitArtifact,
  SpeckitProjectState,
  SpeckitTaskRef,
} from "./project-workbench-types.ts";

const ARTIFACT_TYPES = new Set<SpeckitArtifact["artifactType"]>([
  "spec",
  "plan",
  "tasks",
  "research",
  "data-model",
  "quickstart",
  "contract",
  "checklist",
]);

function normalizeString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeArtifactType(value: unknown): SpeckitArtifact["artifactType"] | null {
  const normalized = normalizeString(value) as SpeckitArtifact["artifactType"];
  return ARTIFACT_TYPES.has(normalized) ? normalized : null;
}

function featureLabelFromDirectory(featureDirectory: string): string {
  const base = featureDirectory.split(/[\\/]/).filter(Boolean).pop() ?? featureDirectory;
  return base.replace(/^\d+-/, "").replace(/[-_]+/g, " ").trim() || base;
}

function readinessForArtifact(params: {
  exists: boolean;
  artifactType: SpeckitArtifact["artifactType"];
  title: string | null;
  contentPreview?: string | null;
}): SpeckitArtifact["readiness"] {
  if (!params.exists) {
    return "missing";
  }
  const content = params.contentPreview?.trim() ?? "";
  if (/NEEDS CLARIFICATION|ACTION REQUIRED|TODO|TBD/i.test(content)) {
    return "blocked";
  }
  if (params.artifactType === "tasks" && /- \[ \] T\d{3}/.test(content)) {
    return "ready";
  }
  if (params.title || content.length > 40) {
    return "ready";
  }
  return "draft";
}

function normalizeTaskStatus(line: string): SpeckitTaskRef["status"] {
  if (/^- \[[xX]\]/.test(line)) {
    return "done";
  }
  if (/\bblocked\b/i.test(line)) {
    return "blocked";
  }
  if (/\bin[- ]progress\b/i.test(line) || /^- \[[~>]\]/.test(line)) {
    return "in-progress";
  }
  if (/^- \[ \]/.test(line)) {
    return "todo";
  }
  return "unknown";
}

export function parseSpeckitTaskRefs(markdown: string, artifactId: string): SpeckitTaskRef[] {
  const normalizedArtifactId = normalizeString(artifactId);
  if (!normalizedArtifactId) {
    return [];
  }
  const refs: SpeckitTaskRef[] = [];
  const lines = markdown.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? "";
    if (!/^- \[[ xX~>]\]/.test(line)) {
      continue;
    }
    const taskIdMatch = /\b(T\d{3})\b/.exec(line);
    const label = line
      .replace(/^- \[[ xX~>]\]\s*/, "")
      .replace(/\s+/g, " ")
      .trim();
    if (!label) {
      continue;
    }
    const priorityMatch = /\[(US\d+|P\d+|P)\]/.exec(line);
    const taskId = taskIdMatch?.[1] ?? `L${index + 1}`;
    refs.push({
      id: `${normalizedArtifactId}:${taskId}`,
      artifactId: normalizedArtifactId,
      taskLabel: label,
      status: normalizeTaskStatus(line),
      priority: priorityMatch?.[1] ?? null,
      sourceLine: index + 1,
    });
  }
  return refs;
}

export function normalizeSpeckitProjectState(raw: RawSpeckitProjectState | null | undefined): SpeckitProjectState {
  if (!raw) {
    return {
      hasSpecifyDirectory: false,
      activeFeatureDirectory: null,
      constitutionPath: null,
      artifacts: [],
      warnings: [],
    };
  }
  const artifacts: SpeckitArtifact[] = [];
  for (const feature of Array.isArray(raw.features) ? raw.features : []) {
    const featureDirectory = normalizeString(feature.featureDirectory);
    if (!featureDirectory) {
      continue;
    }
    const featureLabel = featureLabelFromDirectory(featureDirectory);
    for (const file of Array.isArray(feature.files) ? feature.files : []) {
      const artifactType = normalizeArtifactType(file.artifactType);
      const path = normalizeString(file.path);
      if (!artifactType || !path) {
        continue;
      }
      const id = `${featureDirectory}:${artifactType}:${path}`;
      const title = normalizeString(file.title) || null;
      const contentPreview = normalizeString(file.contentPreview);
      const taskRefs = artifactType === "tasks" && contentPreview
        ? parseSpeckitTaskRefs(contentPreview, id)
        : [];
      artifacts.push({
        id,
        featureDirectory,
        featureLabel,
        artifactType,
        path,
        exists: file.exists === true,
        readiness: readinessForArtifact({
          exists: file.exists === true,
          artifactType,
          title,
          contentPreview,
        }),
        title,
        updatedAt: typeof file.mtime === "number" && Number.isFinite(file.mtime) ? file.mtime : null,
        taskRefs,
      });
    }
  }
  return {
    hasSpecifyDirectory: raw.hasSpecifyDirectory === true,
    activeFeatureDirectory: normalizeString(raw.activeFeatureDirectory) || null,
    constitutionPath: normalizeString(raw.constitutionPath) || null,
    artifacts: artifacts.sort((left, right) => {
      const featureCompare = left.featureDirectory.localeCompare(right.featureDirectory);
      return featureCompare !== 0 ? featureCompare : left.path.localeCompare(right.path);
    }),
    warnings: Array.isArray(raw.warnings)
      ? raw.warnings.filter((item): item is string => typeof item === "string" && Boolean(item.trim()))
      : [],
  };
}
