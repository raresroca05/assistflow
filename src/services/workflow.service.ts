import { WorkflowRepository } from "@/repositories/workflow.repository";
import { WorkflowExecutionRepository } from "@/repositories/workflow-execution.repository";
import { ChatRepository } from "@/repositories/chat.repository";
import { MessageRepository } from "@/repositories/message.repository";
import { getAnthropic, DEFAULT_MODEL } from "@/lib/anthropic";
import { auditLog } from "@/lib/audit";
import { sanitizeText } from "@/lib/sanitize";
import { createWorkflowSchema } from "@/schemas/workflow.schema";
import { UsageService } from "@/services/usage.service";
import { BaseService, type Result } from "./base.service";

class WorkflowServiceClass extends BaseService {
  /**
   * Create a new scheduled workflow.
   */
  async createWorkflow(
    userId: string,
    input: Record<string, unknown>,
  ): Promise<Result<{ id: string }>> {
    const parsed = createWorkflowSchema.safeParse(input);
    if (!parsed.success) {
      return this.fail(parsed.error.issues[0].message);
    }

    const { prompt, intervalValue, intervalUnit, active } = parsed.data;
    const sanitizedPrompt = sanitizeText(prompt);
    const nextRunAt = this.calculateNextRun(
      new Date(),
      intervalValue,
      intervalUnit,
    );

    const workflow = await WorkflowRepository.create({
      userId,
      prompt: sanitizedPrompt,
      intervalValue,
      intervalUnit,
      nextRunAt,
      status: active ? "ACTIVE" : "PAUSED",
    });

    await auditLog({
      userId,
      action: "WORKFLOW_CREATED",
      resource: `workflow:${workflow.id}`,
    });

    return this.ok({ id: workflow.id });
  }

  /**
   * List all workflows for a user.
   */
  async listWorkflows(userId: string) {
    const workflows = await WorkflowRepository.findAllByUser(userId);
    return this.ok(workflows);
  }

  /**
   * Get a single workflow with execution history.
   */
  async getWorkflow(userId: string, workflowId: string) {
    const workflow = await WorkflowRepository.findByIdWithExecutions(
      workflowId,
      userId,
    );
    if (!workflow) {
      return this.fail("Workflow not found", 404);
    }
    return this.ok(workflow);
  }

  /**
   * Pause an active workflow.
   */
  async pauseWorkflow(
    userId: string,
    workflowId: string,
  ): Promise<Result<{ status: string }>> {
    const workflow = await WorkflowRepository.findByIdAndUser(
      workflowId,
      userId,
    );
    if (!workflow) return this.fail("Workflow not found", 404);
    if (workflow.status !== "ACTIVE")
      return this.fail("Workflow is not active");

    await WorkflowRepository.updateStatus(workflowId, "PAUSED");
    await auditLog({
      userId,
      action: "WORKFLOW_PAUSED",
      resource: `workflow:${workflowId}`,
    });
    return this.ok({ status: "PAUSED" });
  }

  /**
   * Resume a paused workflow.
   */
  async resumeWorkflow(
    userId: string,
    workflowId: string,
  ): Promise<Result<{ status: string }>> {
    const workflow = await WorkflowRepository.findByIdAndUser(
      workflowId,
      userId,
    );
    if (!workflow) return this.fail("Workflow not found", 404);
    if (workflow.status !== "PAUSED")
      return this.fail("Workflow is not paused");

    const nextRunAt = this.calculateNextRun(
      new Date(),
      workflow.intervalValue,
      workflow.intervalUnit,
    );
    await WorkflowRepository.updateStatus(workflowId, "ACTIVE");
    await WorkflowRepository.updateAfterExecution(workflowId, nextRunAt);
    await auditLog({
      userId,
      action: "WORKFLOW_RESUMED",
      resource: `workflow:${workflowId}`,
    });
    return this.ok({ status: "ACTIVE" });
  }

  /**
   * Soft-delete a workflow.
   */
  async deleteWorkflow(
    userId: string,
    workflowId: string,
  ): Promise<Result<{ deleted: boolean }>> {
    const workflow = await WorkflowRepository.findByIdAndUser(
      workflowId,
      userId,
    );
    if (!workflow) return this.fail("Workflow not found", 404);

    await WorkflowRepository.updateStatus(workflowId, "DELETED");
    await auditLog({
      userId,
      action: "WORKFLOW_DELETED",
      resource: `workflow:${workflowId}`,
    });
    return this.ok({ deleted: true });
  }

  /**
   * Manually run a workflow immediately (on-demand).
   */
  async runWorkflow(
    userId: string,
    workflowId: string,
  ): Promise<Result<{ executionId: string; conversationId: string }>> {
    const workflow = await WorkflowRepository.findByIdAndUser(
      workflowId,
      userId,
    );
    if (!workflow) return this.fail("Workflow not found", 404);

    try {
      const result = await this.executeWorkflow(workflow, false);
      return this.ok(result);
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Execution failed";
      return this.fail(errorMsg, 500);
    }
  }

  /**
   * Execute all due workflows. Called by the cron endpoint.
   */
  async executeDueWorkflows(): Promise<
    Result<{ executed: number; failed: number }>
  > {
    const dueWorkflows = await WorkflowRepository.findDue();
    let executed = 0;
    let failed = 0;

    for (const workflow of dueWorkflows) {
      try {
        await this.executeWorkflow(workflow, true);
        executed++;
      } catch (err) {
        console.error(
          `[Workflow] Failed to execute workflow ${workflow.id}:`,
          err,
        );
        failed++;
      }
    }

    return this.ok({ executed, failed });
  }

  /**
   * Execute a single workflow using a persistent conversation with full history.
   *
   * On first run: creates a new Conversation and links it to the Workflow.
   * On subsequent runs: reuses the same Conversation, loads all previous
   * messages, appends the new prompt, and sends the full history to Anthropic.
   * This gives the AI complete context across every execution — exactly like
   * the regular chat flow in streamChatCompletion.
   *
   * advanceSchedule: true for cron runs (advances nextRunAt), false for manual.
   */
  private async executeWorkflow(
    workflow: {
      id: string;
      userId: string;
      prompt: string;
      intervalValue: number;
      intervalUnit: string;
      conversationId?: string | null;
    },
    advanceSchedule: boolean,
  ): Promise<{ executionId: string; conversationId: string }> {
    const execution = await WorkflowExecutionRepository.create({
      workflowId: workflow.id,
    });

    try {
      // 1. Get or create the persistent conversation
      let conversationId = workflow.conversationId;
      if (!conversationId) {
        const title = `Workflow: ${workflow.prompt.slice(0, 50)}${workflow.prompt.length > 50 ? "..." : ""}`;
        const conversation = await ChatRepository.create(
          workflow.userId,
          title,
        );
        conversationId = conversation.id;
        await WorkflowRepository.setConversationId(
          workflow.id,
          conversationId,
        );
      }

      // 2. Store the user message for this execution
      await MessageRepository.create({
        conversationId,
        role: "user",
        content: workflow.prompt,
      });

      // 3. Load conversation history (capped to last MAX_WORKFLOW_HISTORY messages
      //    to prevent unbounded context growth and token costs)
      const dbMessages =
        await MessageRepository.findByConversation(conversationId);

      // 4. Build Anthropic message format, keeping last N message pairs for context
      const allMessages: Array<{
        role: "user" | "assistant";
        content: string;
      }> = [];

      for (const m of dbMessages) {
        if (m.role === "user") {
          allMessages.push({ role: "user", content: m.content });
        } else if (m.role === "assistant") {
          allMessages.push({ role: "assistant", content: m.content });
        }
      }

      // Keep the last 40 messages (≈ 20 execution pairs) for context.
      // This balances having enough history for the AI to spot trends
      // without blowing up the token budget on long-running workflows.
      const MAX_WORKFLOW_HISTORY = 40;
      const messages =
        allMessages.length > MAX_WORKFLOW_HISTORY
          ? allMessages.slice(-MAX_WORKFLOW_HISTORY)
          : allMessages;

      // 5. Check token quota before making the AI call
      const quotaCheck = await UsageService.checkTokenQuota(workflow.userId);
      if (!quotaCheck.success) {
        await WorkflowExecutionRepository.markFailed(
          execution.id,
          "Monthly token limit reached",
        );
        throw new Error("Monthly token limit reached");
      }

      // 6. Call Anthropic with the full conversation history
      const anthropic = getAnthropic();
      const response = await anthropic.messages.create({
        model: DEFAULT_MODEL,
        max_tokens: 4096,
        system:
          "You are AssistFlow, a helpful AI assistant. This is a scheduled workflow that runs periodically. You have full context of all previous runs in this conversation. Respond naturally and helpfully, building on previous context when relevant.",
        messages,
      });

      const assistantText =
        response.content[0]?.type === "text"
          ? response.content[0].text
          : "No response generated.";

      // 7. Record token usage
      await UsageService.recordTokenUsage(
        workflow.userId,
        response.usage.input_tokens,
        response.usage.output_tokens,
        "WORKFLOW",
      );

      // 8. Store the assistant response in the same conversation
      await MessageRepository.create({
        conversationId,
        role: "assistant",
        content: assistantText,
      });

      // 7. Mark execution as successful
      await WorkflowExecutionRepository.markSuccess(
        execution.id,
        conversationId,
      );

      // 8. Advance nextRunAt (only for scheduled runs, not manual)
      if (advanceSchedule) {
        const nextRunAt = this.calculateNextRun(
          new Date(),
          workflow.intervalValue,
          workflow.intervalUnit as "HOUR" | "DAY" | "WEEK" | "MONTH",
        );
        await WorkflowRepository.updateAfterExecution(workflow.id, nextRunAt);
      }

      return { executionId: execution.id, conversationId };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : "Unknown error";
      await WorkflowExecutionRepository.markFailed(execution.id, errorMsg);

      // Still advance nextRunAt to prevent infinite retry loops (scheduled only)
      if (advanceSchedule) {
        const nextRunAt = this.calculateNextRun(
          new Date(),
          workflow.intervalValue,
          workflow.intervalUnit as "HOUR" | "DAY" | "WEEK" | "MONTH",
        );
        await WorkflowRepository.updateAfterExecution(workflow.id, nextRunAt);
      }

      throw err;
    }
  }

  /**
   * Calculate the next run date from a base date.
   */
  private calculateNextRun(
    from: Date,
    value: number,
    unit: "HOUR" | "DAY" | "WEEK" | "MONTH",
  ): Date {
    const next = new Date(from);
    switch (unit) {
      case "HOUR":
        next.setHours(next.getHours() + value);
        break;
      case "DAY":
        next.setDate(next.getDate() + value);
        break;
      case "WEEK":
        next.setDate(next.getDate() + value * 7);
        break;
      case "MONTH":
        next.setMonth(next.getMonth() + value);
        break;
    }
    return next;
  }
}

export const WorkflowService = new WorkflowServiceClass();
