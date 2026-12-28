import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { config } from "./config.js";
import { getClient, type DokployClient } from "./client.js";

type ToolConfig = {
  title?: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  annotations?: {
    readOnlyHint?: boolean;
    destructiveHint?: boolean;
    idempotentHint?: boolean;
    openWorldHint?: boolean;
  };
  _meta?: Record<string, unknown>;
};

type ClientAwareHandler<T extends Record<string, unknown> = Record<string, unknown>> = (
  args: T & { client: DokployClient },
) => Promise<{ content: Array<{ type: "text"; text: string }> }>;

export class InstanceAwareServer {
  private readonly server: McpServer;

  constructor(server: McpServer) {
    this.server = server;
  }

  get raw(): McpServer {
    return this.server;
  }

  registerTool(name: string, toolConfig: ToolConfig, handler: ClientAwareHandler<any>): void {
    if (config.mode === "multi") {
      const augmentedSchema = {
        ...(toolConfig.inputSchema ?? {}),
        instance: z.string().describe("Dokploy instance name (e.g., prod, staging)"),
      };

      const augmentedConfig = { ...toolConfig, inputSchema: augmentedSchema };

      this.server.registerTool(
        name,
        augmentedConfig as any,
        async (args: Record<string, unknown>) => {
          const { instance, ...rest } = args;
          const client = getClient(instance as string);
          return handler({ ...rest, client });
        },
      );
    } else {
      this.server.registerTool(name, toolConfig as any, async (args: Record<string, unknown>) => {
        const client = getClient();
        return handler({ ...args, client });
      });
    }
  }
}
