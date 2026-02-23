import { auth } from "@/lib/auth";
import { UserService } from "@/services/user.service";
import { applyRateLimit } from "@/lib/with-rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";

export async function GET() {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const result = await UserService.listSessions(session.user.id);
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

// DELETE all other sessions
export async function DELETE() {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const result = await UserService.terminateAllOtherSessions(
      session.user.id,
    );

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
