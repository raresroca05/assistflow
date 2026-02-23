import { auth } from "@/lib/auth";
import { ConnectionService } from "@/services/connection.service";
import { errorResponse, unauthorized } from "@/lib/errors";

// GET /api/connections — list toolkits with user's connection status
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const result = await ConnectionService.listToolkitsWithStatus(
      session.user.id,
    );

    if (!result.success) {
      return Response.json(
        { error: result.error.message },
        { status: result.error.statusCode },
      );
    }

    return Response.json({ toolkits: result.data });
  } catch (error) {
    return errorResponse(error);
  }
}
