import Anthropic from "@anthropic-ai/sdk";
import { getAnthropic, DEFAULT_MODEL } from "@/lib/anthropic";
import { getComposio } from "@/lib/composio";
import { MessageRepository } from "@/repositories/message.repository";
import { ChatRepository } from "@/repositories/chat.repository";
import { ConnectionRepository } from "@/repositories/connection.repository";
import { ConnectionService } from "@/services/connection.service";
import { UsageService } from "@/services/usage.service";
import { auditLog } from "@/lib/audit";
import { sanitizeToolResult } from "@/lib/sanitize";
import type { Prisma } from "@/generated/prisma/client";

const MAX_TOOL_ITERATIONS = 5;
const COMPOSIO_TOOL_LIMIT = 100;

/**
 * Module-level cache mapping tool names to their toolkit slugs.
 * Populated by getAvailableTools() and consumed by executeTool().
 * Keyed by userId to avoid cross-user leakage.
 */
const toolToToolkitMap = new Map<string, Map<string, string>>();

/**
 * Build a dynamic system prompt that includes the user's connected apps.
 */
async function buildSystemPrompt(userId: string): Promise<string> {
  const connections = await ConnectionRepository.findAllByUser(userId);
  const activeConnections = connections.filter((c) => c.status === "active");

  const connectedApps =
    activeConnections.length > 0
      ? activeConnections.map((c) => c.toolkitSlug).join(", ")
      : "none";

  return `You are AssistFlow, a helpful AI assistant powered by Claude. You can converse naturally and also execute actions across connected third-party applications.

Current user's connected apps: ${connectedApps}

Guidelines:
- Be concise and helpful
- When the user asks you to perform an action (send email, create issue, etc.), use the appropriate tool
- If a required app is not connected, let the user know they need to connect it from the Connections page
- Always confirm before performing destructive actions (deleting, modifying existing content)
- Format responses with markdown when appropriate`;
}

/**
 * Fetch available tool definitions from Composio for the user's connected apps.
 * Returns them in Anthropic's tool format.
 *
 * Side-effects:
 * - Populates toolToToolkitMap for reliable tool→toolkit resolution in executeTool()
 * - Verifies connection health and marks expired connections
 */
async function getAvailableTools(
  userId: string,
): Promise<Anthropic.Messages.Tool[]> {
  try {
    const connections = await ConnectionRepository.findAllByUser(userId);
    const activeConnections = connections.filter((c) => c.status === "active");

    if (activeConnections.length === 0) return [];

    // Verify connection health with Composio in parallel
    const healthChecks = await Promise.all(
      activeConnections.map(async (c) => {
        if (!c.composioAccountId) return { conn: c, healthy: false };
        const healthy = await ConnectionService.verifyConnectionHealth(
          userId,
          c.composioAccountId,
          c.toolkitSlug,
        );
        return { conn: c, healthy };
      }),
    );

    const healthyConnections = healthChecks
      .filter((h) => h.healthy)
      .map((h) => h.conn);

    if (healthyConnections.length === 0) return [];

    const composio = getComposio();
    const tools: Anthropic.Messages.Tool[] = [];
    const toolkitSlugs = healthyConnections.map((c) => c.toolkitSlug);

    // Build a fresh tool→toolkit map for this user
    const userToolMap = new Map<string, string>();

    try {
      // Fetch tool schemas from Composio for all connected toolkits
      // Pass limit to avoid the default cap of 20 tools
      const composioTools = await composio.tools.get(userId, {
        toolkits: toolkitSlugs,
        limit: COMPOSIO_TOOL_LIMIT,
      });

      // composioTools is an array of provider-wrapped tools
      // We need to extract the raw tool definitions for Anthropic's format
      for (const tool of composioTools as Array<{
        name?: string;
        description?: string;
        input_schema?: Record<string, unknown>;
        toolkit?: { slug?: string };
        function?: {
          name?: string;
          description?: string;
          parameters?: Record<string, unknown>;
        };
      }>) {
        // The Composio SDK may wrap tools in OpenAI format by default
        // We need to extract and convert to Anthropic format
        const name = tool.name ?? tool.function?.name;
        const description =
          tool.description ?? tool.function?.description;
        const inputSchema =
          tool.input_schema ?? tool.function?.parameters;

        if (!name) continue;

        // Build the tool→toolkit lookup from the SDK response
        if (tool.toolkit?.slug) {
          userToolMap.set(name.toLowerCase(), tool.toolkit.slug.toLowerCase());
        }

        tools.push({
          name,
          description: description ?? `Tool from Composio`,
          input_schema: (inputSchema as Anthropic.Messages.Tool["input_schema"]) ?? {
            type: "object" as const,
            properties: {},
          },
        });
      }
    } catch (err) {
      console.error("[AI] Failed to fetch tools from Composio:", err);
    }

    // Store the map for executeTool() to use
    toolToToolkitMap.set(userId, userToolMap);

    return tools;
  } catch {
    return [];
  }
}

/**
 * Resolve which connected account owns a given tool.
 *
 * Strategy:
 * 1. Use the toolToToolkitMap (populated by getAvailableTools) for an exact match
 * 2. Fall back to prefix matching if the map doesn't have the tool
 */
function resolveConnectionForTool(
  toolName: string,
  userId: string,
  activeConnections: Array<{ toolkitSlug: string; composioAccountId: string | null }>,
) {
  const userMap = toolToToolkitMap.get(userId);
  const toolkitSlug = userMap?.get(toolName.toLowerCase());

  if (toolkitSlug) {
    return activeConnections.find(
      (c) => c.toolkitSlug.toLowerCase() === toolkitSlug,
    );
  }

  // Fallback: prefix matching (less reliable, but covers edge cases
  // where getAvailableTools wasn't called in this request cycle)
  return activeConnections.find((c) =>
    toolName.toLowerCase().startsWith(c.toolkitSlug.toLowerCase()),
  );
}

/**
 * Execute a tool call via Composio and return the result.
 */
async function executeTool(
  userId: string,
  toolName: string,
  toolInput: Record<string, unknown>,
): Promise<string> {
  try {
    const composio = getComposio();
    const connections = await ConnectionRepository.findAllByUser(userId);
    const activeConnections = connections.filter((c) => c.status === "active");

    // Resolve the connected account using the toolkit map
    const conn = resolveConnectionForTool(toolName, userId, activeConnections);

    if (!conn?.composioAccountId) {
      return `Error: No connected account found for tool "${toolName}". Ask the user to connect the app from Connections page.`;
    }

    const result = await composio.tools.execute(toolName, {
      userId,
      connectedAccountId: conn.composioAccountId,
      arguments: toolInput,
      dangerouslySkipVersionCheck: true,
    });

    await auditLog({
      userId,
      action: "TOOL_EXECUTED",
      resource: `tool:${toolName}`,
      metadata: { toolName, success: true },
    });

    const resultStr = JSON.stringify(
      (result as { data?: unknown }).data ?? result,
    );
    return sanitizeToolResult(resultStr);
  } catch (err) {
    await auditLog({
      userId,
      action: "TOOL_EXECUTION_FAILED",
      resource: `tool:${toolName}`,
      metadata: {
        toolName,
        error: err instanceof Error ? err.message : "Unknown error",
      },
    });

    return `Error executing tool "${toolName}": ${err instanceof Error ? err.message : "Unknown error"}`;
  }
}

interface StreamCallbacks {
  onTextDelta: (text: string) => void;
  onToolUse: (toolName: string) => void;
  onDone: (messageId: string) => void;
  onError: (error: string) => void;
}

/**
 * Stream a chat completion with tool use loop.
 *
 * Flow:
 * 1. Send messages to Claude with available tools
 * 2. If Claude responds with tool_use, execute the tool via Composio
 * 3. Feed tool results back to Claude
 * 4. Repeat up to MAX_TOOL_ITERATIONS
 * 5. Stream final text response
 */
export async function streamChatCompletion(
  userId: string,
  conversationId: string,
  callbacks: StreamCallbacks,
): Promise<void> {
  // Pre-check token quota before making the expensive AI call
  const quotaCheck = await UsageService.checkTokenQuota(userId);
  if (!quotaCheck.success) {
    callbacks.onError(quotaCheck.error.message);
    return;
  }

  const anthropic = getAnthropic();

  // Load conversation history
  const dbMessages = await MessageRepository.findByConversation(conversationId);

  // Build Anthropic message format
  const messages: Anthropic.Messages.MessageParam[] = dbMessages.map((m) => {
    if (m.role === "user") {
      return { role: "user" as const, content: m.content };
    }

    // Assistant messages might have tool use blocks
    if (m.toolCalls && Array.isArray(m.toolCalls)) {
      const content: Anthropic.Messages.ContentBlockParam[] = [];
      if (m.content) {
        content.push({ type: "text", text: m.content });
      }
      for (const tc of m.toolCalls as Array<{
        id: string;
        name: string;
        input: Record<string, unknown>;
      }>) {
        content.push({
          type: "tool_use",
          id: tc.id,
          name: tc.name,
          input: tc.input,
        });
      }
      return { role: "assistant" as const, content };
    }

    // Tool results
    if (m.role === "tool" && m.toolResults && Array.isArray(m.toolResults)) {
      const content: Anthropic.Messages.ToolResultBlockParam[] = (
        m.toolResults as Array<{ tool_use_id: string; content: string }>
      ).map((tr) => ({
        type: "tool_result",
        tool_use_id: tr.tool_use_id,
        content: tr.content,
      }));
      return { role: "user" as const, content };
    }

    return { role: "assistant" as const, content: m.content };
  });

  // Build system prompt and tools
  const [systemPrompt, tools] = await Promise.all([
    buildSystemPrompt(userId),
    getAvailableTools(userId),
  ]);

  let iterations = 0;

  while (iterations < MAX_TOOL_ITERATIONS) {
    iterations++;

    const requestParams: Anthropic.Messages.MessageCreateParamsStreaming = {
      model: DEFAULT_MODEL,
      max_tokens: 4096,
      system: systemPrompt,
      messages,
      stream: true,
      ...(tools.length > 0 ? { tools } : {}),
    };

    const stream = anthropic.messages.stream(requestParams);
    let streamUsage = { input_tokens: 0, output_tokens: 0 };

    let fullText = "";
    const toolCalls: Array<{
      id: string;
      name: string;
      input: Record<string, unknown>;
    }> = [];
    let currentToolId = "";
    let currentToolName = "";
    let currentToolInput = "";

    for await (const event of stream) {
      if (event.type === "content_block_start") {
        if (event.content_block.type === "tool_use") {
          currentToolId = event.content_block.id;
          currentToolName = event.content_block.name;
          currentToolInput = "";
          callbacks.onToolUse(currentToolName);
        }
      }

      if (event.type === "content_block_delta") {
        if (event.delta.type === "text_delta") {
          fullText += event.delta.text;
          callbacks.onTextDelta(event.delta.text);
        }
        if (event.delta.type === "input_json_delta") {
          currentToolInput += event.delta.partial_json;
        }
      }

      if (event.type === "content_block_stop" && currentToolName) {
        let parsedInput: Record<string, unknown> = {};
        try {
          parsedInput = JSON.parse(currentToolInput || "{}");
        } catch {
          // Invalid JSON — use empty input
        }

        toolCalls.push({
          id: currentToolId,
          name: currentToolName,
          input: parsedInput,
        });

        currentToolName = "";
        currentToolInput = "";
      }
    }

    // Capture token usage from the stream
    try {
      const finalMsg = await stream.finalMessage();
      streamUsage = finalMsg.usage;
      await UsageService.recordTokenUsage(
        userId,
        finalMsg.usage.input_tokens,
        finalMsg.usage.output_tokens,
        "CHAT",
      );
    } catch {
      // Non-critical: usage recording should not break the chat
    }

    // If Claude used tools, execute them and continue the loop
    if (toolCalls.length > 0) {
      // Store the assistant message with tool calls
      await MessageRepository.create({
        conversationId,
        role: "assistant",
        content: fullText,
        toolCalls: toolCalls as unknown as Prisma.InputJsonValue,
      });

      // Execute each tool and collect results
      const toolResults: Array<{ tool_use_id: string; content: string }> = [];

      for (const tc of toolCalls) {
        const result = await executeTool(userId, tc.name, tc.input);
        toolResults.push({ tool_use_id: tc.id, content: result });
      }

      // Store tool results
      await MessageRepository.create({
        conversationId,
        role: "tool",
        content: "Tool execution results",
        toolResults: toolResults as unknown as Prisma.InputJsonValue,
      });

      // Add to messages for next iteration
      const assistantContent: Anthropic.Messages.ContentBlockParam[] = [];
      if (fullText) {
        assistantContent.push({ type: "text", text: fullText });
      }
      for (const tc of toolCalls) {
        assistantContent.push({
          type: "tool_use",
          id: tc.id,
          name: tc.name,
          input: tc.input,
        });
      }
      messages.push({ role: "assistant", content: assistantContent });

      const userContent: Anthropic.Messages.ToolResultBlockParam[] =
        toolResults.map((tr) => ({
          type: "tool_result",
          tool_use_id: tr.tool_use_id,
          content: tr.content,
        }));
      messages.push({ role: "user", content: userContent });

      // Reset for next iteration
      fullText = "";
      continue;
    }

    // No tool calls — store final text response and we're done
    const assistantMessage = await MessageRepository.create({
      conversationId,
      role: "assistant",
      content: fullText,
      tokenCount: streamUsage.input_tokens + streamUsage.output_tokens,
    });

    callbacks.onDone(assistantMessage.id);
    return;
  }

  // If we exceeded max iterations, store whatever we have
  const msg = await MessageRepository.create({
    conversationId,
    role: "assistant",
    content:
      "I've reached the maximum number of tool call iterations. Here's what I have so far. Please try breaking your request into smaller steps.",
  });
  callbacks.onDone(msg.id);
}

/**
 * Auto-generate a conversation title after the first exchange.
 * Uses a cheap Claude call to summarize the first message into a short title.
 */
export async function autoTitle(
  userId: string,
  conversationId: string,
  firstUserMessage: string,
): Promise<string> {
  try {
    const anthropic = getAnthropic();

    const response = await anthropic.messages.create({
      model: DEFAULT_MODEL,
      max_tokens: 30,
      messages: [
        {
          role: "user",
          content: `Generate a very short title (3-6 words, no quotes) for a chat that starts with this message:\n\n"${firstUserMessage.slice(0, 200)}"`,
        },
      ],
    });

    // Track auto-title token usage
    await UsageService.recordTokenUsage(
      userId,
      response.usage.input_tokens,
      response.usage.output_tokens,
      "CHAT",
    );

    const title =
      response.content[0]?.type === "text"
        ? response.content[0].text.trim().replace(/^["']|["']$/g, "")
        : "New Chat";

    await ChatRepository.updateTitle(conversationId, title.slice(0, 200));
    return title;
  } catch {
    return "New Chat";
  }
}
