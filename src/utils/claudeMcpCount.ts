import { readFileSync } from "node:fs";
import path from "node:path";

type ClaudeConfig = {
  projects?: Record<
    string,
    {
      mcpServers?: Record<string, unknown>;
    }
  >;
};

export function countMcpServersFromClaudeJson(
  configPath: string,
  projectPath: string
): number | undefined {
  const resolvedProject = path.resolve(projectPath);
  const raw = readFileSync(configPath, { encoding: "utf8" });
  const cfg = JSON.parse(raw) as ClaudeConfig;
  const projects = cfg.projects ?? {};
  const project = projects[resolvedProject];
  if (!project || !project.mcpServers) return undefined;
  return Object.keys(project.mcpServers).length;
}
