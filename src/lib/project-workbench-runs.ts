import type { AssistedRun, ValidationResult } from "./project-workbench-types.ts";

function timestamp(): number {
  return Date.now();
}

export function createValidationResult(params?: Partial<ValidationResult>): ValidationResult {
  const now = timestamp();
  return {
    source: params?.source ?? "none",
    commands: params?.commands ?? [],
    status: params?.status ?? "not-run",
    summary: params?.summary ?? "Validation has not run.",
    failureDetails: params?.failureDetails ?? null,
    confirmedByUser: params?.confirmedByUser ?? false,
    createdAt: params?.createdAt ?? now,
    updatedAt: params?.updatedAt ?? now,
  };
}

export function createAssistedRun(params: {
  id: string;
  sessionKey: string;
  projectPath: string;
  workItemId: string | null;
  goal: string;
  validationResult?: ValidationResult | null;
}): AssistedRun {
  const now = timestamp();
  return {
    id: params.id,
    sessionKey: params.sessionKey,
    projectPath: params.projectPath,
    workItemId: params.workItemId,
    goal: params.goal,
    state: "queued",
    writeScope: "bound-project",
    touchedFiles: [],
    toolActivityIds: [],
    validationResult: params.validationResult ?? createValidationResult(),
    confirmationRequests: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function transitionAssistedRun(
  run: AssistedRun,
  patch: Partial<Omit<AssistedRun, "id" | "createdAt">>,
): AssistedRun {
  return {
    ...run,
    ...patch,
    id: run.id,
    createdAt: run.createdAt,
    updatedAt: timestamp(),
  };
}

export function canMarkAssistedRunComplete(run: AssistedRun): boolean {
  const validation = run.validationResult;
  return validation?.status === "passed" || validation?.status === "excepted";
}

export function selectValidationSource(params: {
  taskCommands?: string[];
  specCommands?: string[];
  projectGuidanceCommands?: string[];
  userOverrideCommands?: string[];
}): ValidationResult {
  if (params.userOverrideCommands && params.userOverrideCommands.length > 0) {
    return createValidationResult({
      source: "user-override",
      commands: params.userOverrideCommands,
      summary: "Using user-selected validation.",
    });
  }
  if (params.taskCommands && params.taskCommands.length > 0) {
    return createValidationResult({
      source: "task",
      commands: params.taskCommands,
      summary: "Using validation from the active task.",
    });
  }
  if (params.specCommands && params.specCommands.length > 0) {
    return createValidationResult({
      source: "spec",
      commands: params.specCommands,
      summary: "Using validation from the active spec.",
    });
  }
  if (params.projectGuidanceCommands && params.projectGuidanceCommands.length > 0) {
    return createValidationResult({
      source: "project-guidance",
      commands: params.projectGuidanceCommands,
      summary: "Using validation from project guidance.",
    });
  }
  return createValidationResult({
    source: "none",
    commands: [],
    summary: "No validation command discovered.",
  });
}
