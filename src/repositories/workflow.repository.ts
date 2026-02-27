import { prisma } from "@/lib/prisma";
import type { WorkflowStatus, WorkflowInterval } from "@/generated/prisma/client";

export class WorkflowRepository {
  static async create(data: {
    userId: string;
    prompt: string;
    intervalValue: number;
    intervalUnit: WorkflowInterval;
    nextRunAt: Date;
    status?: WorkflowStatus;
  }) {
    return prisma.workflow.create({ data });
  }

  static async findByIdAndUser(id: string, userId: string) {
    return prisma.workflow.findFirst({
      where: { id, userId },
    });
  }

  static async findAllByUser(userId: string) {
    return prisma.workflow.findMany({
      where: { userId, status: { not: "DELETED" } },
      orderBy: { createdAt: "desc" },
      include: {
        _count: { select: { executions: true } },
        executions: {
          orderBy: { startedAt: "desc" },
          take: 1,
          select: { status: true, startedAt: true, completedAt: true },
        },
      },
    });
  }

  static async findByIdWithExecutions(id: string, userId: string) {
    return prisma.workflow.findFirst({
      where: { id, userId },
      include: {
        executions: {
          orderBy: { startedAt: "desc" },
          take: 50,
        },
      },
    });
  }

  static async updateStatus(id: string, status: WorkflowStatus) {
    return prisma.workflow.update({
      where: { id },
      data: { status },
    });
  }

  static async setConversationId(id: string, conversationId: string) {
    return prisma.workflow.update({
      where: { id },
      data: { conversationId },
    });
  }

  static async updateAfterExecution(id: string, nextRunAt: Date) {
    return prisma.workflow.update({
      where: { id },
      data: { lastRunAt: new Date(), nextRunAt },
    });
  }

  /** Find all active workflows that are due for execution. */
  static async findDue() {
    return prisma.workflow.findMany({
      where: {
        status: "ACTIVE",
        nextRunAt: { lte: new Date() },
      },
      include: { user: { select: { id: true } } },
    });
  }
}
