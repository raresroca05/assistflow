import { UserRepository } from "@/repositories/user.repository";
import { AuditRepository } from "@/repositories/audit.repository";
import { ToolkitRepository } from "@/repositories/toolkit.repository";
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
}

export const AdminService = new AdminServiceClass();
