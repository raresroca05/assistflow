import { auth } from "@/lib/auth";
import { UserService } from "@/services/user.service";
import { errorResponse, unauthorized } from "@/lib/errors";

export async function GET() {
  try {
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
