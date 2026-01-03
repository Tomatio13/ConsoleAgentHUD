import { readFileSync } from "node:fs";

/**
 * Count MCP server entries from Codex config.toml.
 * We support both:
 *   [mcp_servers.NAME]
 *   [mcpServers.NAME]
 */
export function countMcpServersFromConfigToml(configPath: string): number {
  const s = readFileSync(configPath, "utf8");
  const names = new Set<string>();

  const re = /^\[(mcp_servers|mcpServers)\.([^\]]+)\]\s*$/gm;
  for (;;) {
    const m = re.exec(s);
    if (!m) break;
    const name = m[2]?.trim();
    if (name) names.add(name);
  }
  return names.size;
}

