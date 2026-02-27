import { getComposio } from "@/lib/composio";
import { ConnectionRepository } from "@/repositories/connection.repository";
import { ToolkitRepository } from "@/repositories/toolkit.repository";
import { UsageService } from "@/services/usage.service";
import { auditLog } from "@/lib/audit";
import { BaseService, type Result } from "./base.service";

interface ToolkitWithConnection {
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  category: string | null;
  enabled: boolean;
  connectionStatus: "none" | "pending" | "active" | "expired" | "revoked";
  connectedAt: Date | null;
  lastUsedAt: Date | null;
}

class ConnectionServiceClass extends BaseService {
  /**
   * List all available toolkits with the user's connection status for each.
   */
  async listToolkitsWithStatus(
    userId: string,
  ): Promise<Result<ToolkitWithConnection[]>> {
    const [toolkits, connections] = await Promise.all([
      ToolkitRepository.findAllEnabled(),
      ConnectionRepository.findAllByUser(userId),
    ]);

    const connectionMap = new Map(
      connections.map((c) => [c.toolkitSlug, c]),
    );

    const result: ToolkitWithConnection[] = toolkits.map((tk) => {
      const conn = connectionMap.get(tk.slug);
      return {
        slug: tk.slug,
        name: tk.name,
        description: tk.description,
        icon: tk.icon,
        category: tk.category,
        enabled: tk.enabled,
        connectionStatus: (conn?.status as ToolkitWithConnection["connectionStatus"]) ?? "none",
        connectedAt: conn?.connectedAt ?? null,
        lastUsedAt: conn?.lastUsedAt ?? null,
      };
    });

    return this.ok(result);
  }

  /**
   * Initiate OAuth connection for a toolkit.
   * Returns a URL that the user should be redirected to for auth.
   */
  async initiateConnection(
    userId: string,
    toolkitSlug: string,
  ): Promise<Result<{ redirectUrl: string }>> {
    // Check connection limit before starting OAuth
    const limitCheck = await UsageService.checkConnectionQuota(userId);
    if (!limitCheck.success) {
      return this.fail(limitCheck.error.message, limitCheck.error.statusCode);
    }

    // Verify toolkit exists and is enabled
    const toolkit = await ToolkitRepository.findBySlug(toolkitSlug);
    if (!toolkit || !toolkit.enabled) {
      return this.fail("Toolkit not found or not enabled", 404);
    }

    try {
      const composio = getComposio();

      // Set connection as pending
      await ConnectionRepository.upsertPending(userId, toolkitSlug);

      // Initiate OAuth via Composio
      const connectionRequest = await composio.toolkits.authorize(
        userId,
        toolkitSlug,
      );

      const redirectUrl =
        (connectionRequest as { redirectUrl?: string }).redirectUrl ??
        (connectionRequest as { url?: string }).url ??
        "";

      if (!redirectUrl) {
        return this.fail("Failed to get OAuth redirect URL from Composio");
      }

      return this.ok({ redirectUrl });
    } catch (err) {
      console.error(
        `[Connection] Failed to initiate OAuth for ${toolkitSlug}:`,
        err,
      );
      return this.fail("Failed to initiate connection. Please try again.");
    }
  }

  /**
   * Handle OAuth callback — verify the connection and activate it.
   */
  async handleCallback(
    userId: string,
    toolkitSlug: string,
    composioAccountId: string,
  ): Promise<Result<{ status: string }>> {
    const toolkit = await ToolkitRepository.findBySlug(toolkitSlug);
    if (!toolkit || !toolkit.enabled) {
      return this.fail("Toolkit not found or not enabled", 404);
    }

    await ConnectionRepository.activate(userId, toolkitSlug, composioAccountId);

    await auditLog({
      userId,
      action: "CONNECTION_AUTHORIZED",
      resource: `toolkit:${toolkitSlug}`,
      metadata: { toolkitSlug },
    });

    return this.ok({ status: "active" });
  }

  /**
   * Disconnect (revoke) a toolkit connection.
   */
  async disconnect(
    userId: string,
    toolkitSlug: string,
  ): Promise<Result<{ status: string }>> {
    const connection = await ConnectionRepository.findByUserAndToolkit(
      userId,
      toolkitSlug,
    );
    if (!connection) {
      return this.fail("Connection not found", 404);
    }

    await ConnectionRepository.revoke(userId, toolkitSlug);

    await auditLog({
      userId,
      action: "CONNECTION_REVOKED",
      resource: `toolkit:${toolkitSlug}`,
      metadata: { toolkitSlug },
    });

    return this.ok({ status: "revoked" });
  }
}

export const ConnectionService = new ConnectionServiceClass();
