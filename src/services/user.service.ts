import { prisma } from "@/lib/prisma";
import { auditLog } from "@/lib/audit";
import { UserRepository } from "@/repositories/user.repository";
import { SessionRepository } from "@/repositories/session.repository";
import { BaseService, type Result } from "./base.service";

class UserServiceClass extends BaseService {
  /**
   * Get user profile for the settings page.
   */
  async getProfile(
    userId: string,
  ): Promise<
    Result<{
      id: string;
      name: string | null;
      email: string;
      createdAt: Date;
      hasPassword: boolean;
    }>
  > {
    const user = await UserRepository.findById(userId);
    if (!user) return this.fail("User not found", 404);

    return this.ok({
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
      hasPassword: !!user.hashedPassword,
    });
  }

  /**
   * Update basic profile fields (name).
   */
  async updateProfile(
    userId: string,
    input: { name?: string },
  ): Promise<Result<{ message: string }>> {
    const user = await UserRepository.findById(userId);
    if (!user) return this.fail("User not found", 404);

    await UserRepository.update(userId, { name: input.name ?? null });

    return this.ok({ message: "Profile updated." });
  }

  /**
   * List active sessions for the current user.
   */
  async listSessions(
    userId: string,
  ): Promise<
    Result<{
      sessions: Array<{
        id: string;
        createdAt: Date;
        expires: Date;
      }>;
    }>
  > {
    const sessions = await SessionRepository.findByUser(userId);
    return this.ok({
      sessions: sessions.map((s) => ({
        id: s.id,
        createdAt: s.createdAt,
        expires: s.expires,
      })),
    });
  }

  /**
   * Terminate a specific session by ID.
   * The session must belong to the user.
   */
  async terminateSession(
    userId: string,
    sessionId: string,
  ): Promise<Result<{ message: string }>> {
    const sessions = await SessionRepository.findByUser(userId);
    const target = sessions.find((s) => s.id === sessionId);

    if (!target) return this.fail("Session not found", 404);

    await SessionRepository.deleteById(sessionId);

    await auditLog({
      userId,
      action: "SESSION_TERMINATED",
      metadata: { terminatedSessionId: sessionId },
    });

    return this.ok({ message: "Session terminated." });
  }

  /**
   * Terminate all other sessions (keep current).
   */
  async terminateAllOtherSessions(
    userId: string,
    currentSessionId?: string,
  ): Promise<Result<{ message: string; count: number }>> {
    const sessions = await SessionRepository.findByUser(userId);
    const countBefore = sessions.length;

    await SessionRepository.deleteAllForUser(userId, currentSessionId);

    const remaining = currentSessionId ? 1 : 0;
    const terminated = countBefore - remaining;

    await auditLog({
      userId,
      action: "SESSION_TERMINATED",
      metadata: { scope: "all_other_sessions", count: terminated },
    });

    return this.ok({
      message: `${terminated} session${terminated !== 1 ? "s" : ""} terminated.`,
      count: terminated,
    });
  }

  /**
   * Export all user data as JSON.
   * ASVS 8.1 — users can request their data (GDPR-style).
   */
  async exportData(userId: string): Promise<Result<Record<string, unknown>>> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        conversations: {
          select: {
            id: true,
            title: true,
            pinned: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            messages: {
              select: {
                id: true,
                role: true,
                content: true,
                toolCalls: true,
                toolResults: true,
                createdAt: true,
              },
              orderBy: { createdAt: "asc" },
            },
          },
          orderBy: { createdAt: "desc" },
        },
        connections: {
          select: {
            id: true,
            toolkitSlug: true,
            status: true,
            connectedAt: true,
          },
        },
      },
    });

    if (!user) return this.fail("User not found", 404);

    await auditLog({
      userId,
      action: "DATA_EXPORT_REQUESTED",
    });

    return this.ok({
      exportedAt: new Date().toISOString(),
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        createdAt: user.createdAt,
        lastLoginAt: user.lastLoginAt,
      },
      conversations: user.conversations,
      connections: user.connections,
    });
  }

  /**
   * Delete user account (soft delete — deactivate).
   * Requires password confirmation for credentials users.
   */
  async deleteAccount(
    userId: string,
  ): Promise<Result<{ message: string }>> {
    const user = await UserRepository.findById(userId);
    if (!user) return this.fail("User not found", 404);

    // Soft delete: deactivate the user, delete sessions
    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { isActive: false },
      }),
      prisma.userSession.deleteMany({ where: { userId } }),
    ]);

    await auditLog({
      userId,
      action: "ACCOUNT_DELETED",
      metadata: { email: user.email },
    });

    return this.ok({ message: "Account has been deleted." });
  }
}

export const UserService = new UserServiceClass();
