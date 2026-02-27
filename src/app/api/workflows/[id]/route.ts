import { auth } from "@/lib/auth";
import { WorkflowService } from "@/services/workflow.service";
import { applyRateLimit } from "@/lib/with-rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";

// GET /api/workflows/[id] — get workflow detail with executions
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const { id } = await params;
    const result = await WorkflowService.getWorkflow(session.user.id, id);

    if (!result.success) {
      return Response.json(
        { error: result.error.message },
        { status: result.error.statusCode },
      );
    }
    return Response.json({ workflow: result.data });
  } catch (error) {
    return errorResponse(error);
  }
}

// PATCH /api/workflows/[id] — pause, resume, or run manually
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const { id } = await params;
    const body = await request.json();

    if (body.action === "pause") {
      const result = await WorkflowService.pauseWorkflow(session.user.id, id);
      if (!result.success) {
        return Response.json(
          { error: result.error.message },
          { status: result.error.statusCode },
        );
      }
      return Response.json(result.data);
    }

    if (body.action === "resume") {
      const result = await WorkflowService.resumeWorkflow(session.user.id, id);
      if (!result.success) {
        return Response.json(
          { error: result.error.message },
          { status: result.error.statusCode },
        );
      }
      return Response.json(result.data);
    }

    if (body.action === "run") {
      const result = await WorkflowService.runWorkflow(session.user.id, id);
      if (!result.success) {
        return Response.json(
          { error: result.error.message },
          { status: result.error.statusCode },
        );
      }
      return Response.json(result.data);
    }

    return Response.json({ error: "Invalid action" }, { status: 400 });
  } catch (error) {
    return errorResponse(error);
  }
}

// DELETE /api/workflows/[id] — soft-delete
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const { id } = await params;
    const result = await WorkflowService.deleteWorkflow(session.user.id, id);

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
