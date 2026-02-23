import { auth } from "@/lib/auth";
import { ConnectionService } from "@/services/connection.service";
import { applyRateLimit } from "@/lib/with-rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";

// POST /api/connections/[slug]/callback — handle OAuth callback
export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const { slug } = await params;
    const body = await request.json();

    if (!body.composioAccountId) {
      return Response.json(
        { error: "Missing composioAccountId" },
        { status: 400 },
      );
    }

    const result = await ConnectionService.handleCallback(
      session.user.id,
      slug,
      body.composioAccountId,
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
