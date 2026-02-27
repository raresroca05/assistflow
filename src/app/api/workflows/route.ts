import { auth } from "@/lib/auth";
import { WorkflowService } from "@/services/workflow.service";
import { applyRateLimit } from "@/lib/with-rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";

// GET /api/workflows — list all workflows for current user
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const result = await WorkflowService.listWorkflows(session.user.id);
    if (!result.success) {
      return Response.json(
        { error: result.error.message },
        { status: result.error.statusCode },
      );
    }
    return Response.json({ workflows: result.data });
  } catch (error) {
    return errorResponse(error);
  }
}

// POST /api/workflows — create a new workflow
export async function POST(request: Request) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const body = await request.json().catch(() => ({}));
    const result = await WorkflowService.createWorkflow(
      session.user.id,
      body,
    );

    if (!result.success) {
      return Response.json(
        { error: result.error.message },
        { status: result.error.statusCode },
      );
    }
    return Response.json(result.data, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
