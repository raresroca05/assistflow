import { prisma } from "@/lib/prisma";

export class WorkflowExecutionRepository {
  static async create(data: { workflowId: string; status?: string }) {
    return prisma.workflowExecution.create({ data });
  }

  static async markSuccess(id: string, conversationId: string) {
    return prisma.workflowExecution.update({
      where: { id },
      data: {
        status: "success",
        conversationId,
        completedAt: new Date(),
      },
    });
  }

  static async markFailed(id: string, error: string) {
    return prisma.workflowExecution.update({
      where: { id },
      data: {
        status: "failed",
        error,
        completedAt: new Date(),
      },
    });
  }
}
