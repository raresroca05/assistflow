import { WorkflowService } from "@/services/workflow.service";
import { errorResponse } from "@/lib/errors";

// POST /api/workflows/execute — cron trigger to execute due workflows
// Secured by CRON_SECRET, not user session auth.
export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret || authHeader !== `Bearer ${cronSecret}`) {
      return Response.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await WorkflowService.executeDueWorkflows();

    if (!result.success) {
      return Response.json(
        { error: result.error.message },
        { status: result.error.statusCode },
      );
    }

    return Response.json(result.data);
  } catch (error) {
    return errorResponse(error);
  }
}
