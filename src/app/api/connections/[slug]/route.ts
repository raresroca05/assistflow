import { auth } from "@/lib/auth";
import { ConnectionService } from "@/services/connection.service";
import { checkRateLimit, rateLimiters } from "@/lib/rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";

// POST /api/connections/[slug] — initiate OAuth connection
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const rl = await checkRateLimit(rateLimiters.oauth, session.user.id);
    if (!rl.success) {
      return Response.json(
        { error: "Too many connection attempts. Please try again later." },
        { status: 429 },
      );
    }

    const { slug } = await params;
    const result = await ConnectionService.initiateConnection(
      session.user.id,
      slug,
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

// DELETE /api/connections/[slug] — disconnect a toolkit
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const { slug } = await params;
    const result = await ConnectionService.disconnect(session.user.id, slug);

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
