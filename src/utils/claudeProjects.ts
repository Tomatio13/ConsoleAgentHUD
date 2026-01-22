import path from "node:path";

export function sanitizeClaudeProjectName(cwd: string): string {
  const resolved = path.resolve(cwd);
  const replaced = resolved.split(path.sep).join("-");
  const sanitized = replaced.replace(/[^A-Za-z0-9_-]/g, "-");
  return sanitized.startsWith("-") ? sanitized : `-${sanitized}`;
}

export function resolveClaudeProjectDir(projectsRoot: string, cwd: string): string {
  return path.join(projectsRoot, sanitizeClaudeProjectName(cwd));
}
