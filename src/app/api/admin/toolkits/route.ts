import { auth } from "@/lib/auth";
import { AdminService } from "@/services/admin.service";
import { applyRateLimit } from "@/lib/with-rate-limit";
import { errorResponse, unauthorized, forbidden } from "@/lib/errors";
import type { Role } from "@/generated/prisma/client";

// GET /api/admin/toolkits — list all toolkits
export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();
    if ((session.user as { role?: Role }).role !== "ADMIN") return forbidden();

    const result = await AdminService.listToolkits();
    if (!result.success) {
      return Response.json({ error: result.error.message }, { status: result.error.statusCode });
    }

    return Response.json({ toolkits: result.data });
  } catch (error) {
    return errorResponse(error);
  }
}

// POST /api/admin/toolkits — add a new toolkit from Composio by slug
export async function POST(request: Request) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();
    if ((session.user as { role?: Role }).role !== "ADMIN") return forbidden();

    const body = await request.json();
    const result = await AdminService.addToolkit(
      session.user.id,
      body.slug ?? "",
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

// PATCH /api/admin/toolkits — toggle toolkit enabled
export async function PATCH(request: Request) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();
    if ((session.user as { role?: Role }).role !== "ADMIN") return forbidden();

    const body = await request.json();
    const result = await AdminService.toggleToolkit(session.user.id, body);

    if (!result.success) {
      return Response.json({ error: result.error.message }, { status: result.error.statusCode });
    }

    return Response.json(result.data);
  } catch (error) {
    return errorResponse(error);
  }
}
