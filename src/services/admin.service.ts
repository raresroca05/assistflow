import { UserRepository } from "@/repositories/user.repository";
import { AuditRepository } from "@/repositories/audit.repository";
import { ToolkitRepository } from "@/repositories/toolkit.repository";
import { getComposio } from "@/lib/composio";
import { auditLog } from "@/lib/audit";
import { BaseService, type Result } from "./base.service";
import {
  toolkitToggleSchema,
  userQuerySchema,
  auditLogQuerySchema,
} from "@/schemas/admin.schema";

class AdminServiceClass extends BaseService {
  /**
   * List users with pagination and search (admin only).
   */
  async listUsers(query: Record<string, unknown>) {
    const parsed = userQuerySchema.safeParse(query);
    if (!parsed.success) {
      return this.fail(parsed.error.issues[0].message);
    }

    const { page, limit, search, role } = parsed.data;
    const { users, total } = await UserRepository.findPaginated({
      page,
      limit,
      search,
      role,
    });

    return this.ok({
      users,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  }

  /**
   * Query audit logs (admin only).
   */
  async getAuditLogs(query: Record<string, unknown>) {
    const parsed = auditLogQuerySchema.safeParse(query);
    if (!parsed.success) {
      return this.fail(parsed.error.issues[0].message);
    }

    const { page, limit, action, userId, startDate, endDate } = parsed.data;
    const { logs, total } = await AuditRepository.findPaginated({
      page,
      limit,
      action,
      userId,
      startDate,
      endDate,
    });

    return this.ok({
      logs,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  }

  /**
   * Toggle toolkit enabled state (admin only).
   */
  async toggleToolkit(
    adminUserId: string,
    input: { slug: string; enabled: boolean },
  ): Promise<Result<{ slug: string; enabled: boolean }>> {
    const parsed = toolkitToggleSchema.safeParse(input);
    if (!parsed.success) {
      return this.fail(parsed.error.issues[0].message);
    }

    const { slug, enabled } = parsed.data;

    const toolkit = await ToolkitRepository.findBySlug(slug);
    if (!toolkit) {
      return this.fail("Toolkit not found", 404);
    }

    await ToolkitRepository.toggleEnabled(slug, enabled);

    await auditLog({
      userId: adminUserId,
      action: enabled ? "TOOLKIT_ENABLED" : "TOOLKIT_DISABLED",
      resource: `toolkit:${slug}`,
      metadata: { slug, enabled },
    });

    return this.ok({ slug, enabled });
  }

  /**
   * List all toolkits (admin only).
   */
  async listToolkits() {
    const toolkits = await ToolkitRepository.findAll();
    return this.ok(toolkits);
  }

  /**
   * Add a new toolkit from Composio by slug.
   * Fetches metadata from the Composio API and creates a ToolkitConfig record.
   */
  async addToolkit(
    adminUserId: string,
    slug: string,
  ): Promise<
    Result<{
      id: string;
      slug: string;
      name: string;
      description: string | null;
      category: string | null;
      enabled: boolean;
    }>
  > {
    const trimmed = slug.trim().toLowerCase();
    if (!trimmed) {
      return this.fail("Toolkit slug is required.");
    }

    // Check if already in DB
    const existing = await ToolkitRepository.findBySlug(trimmed);
    if (existing) {
      return this.fail("Toolkit already added.", 409);
    }

    // Fetch from Composio
    let composioToolkit: {
      name: string;
      slug: string;
      meta?: {
        description?: string;
        logo?: string;
        categories?: Array<{ slug: string; name: string }>;
      };
    };

    try {
      const composio = getComposio();
      composioToolkit = await composio.toolkits.get(trimmed);
    } catch {
      return this.fail(
        `Toolkit "${trimmed}" not found on Composio.`,
        404,
      );
    }

    if (!composioToolkit || !composioToolkit.slug) {
      return this.fail(
        `Toolkit "${trimmed}" not found on Composio.`,
        404,
      );
    }

    const category =
      composioToolkit.meta?.categories?.[0]?.name ?? null;

    const created = await ToolkitRepository.create({
      slug: composioToolkit.slug,
      name: composioToolkit.name,
      description: composioToolkit.meta?.description ?? null,
      icon: composioToolkit.meta?.logo ?? null,
      category,
      enabled: false,
    });

    await auditLog({
      userId: adminUserId,
      action: "TOOLKIT_ENABLED",
      resource: `toolkit:${created.slug}`,
      metadata: { slug: created.slug, action: "added_from_composio" },
    });

    return this.ok({
      id: created.id,
      slug: created.slug,
      name: created.name,
      description: created.description,
      category: created.category,
      enabled: created.enabled,
    });
  }
}

export const AdminService = new AdminServiceClass();
