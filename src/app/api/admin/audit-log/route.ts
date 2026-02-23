import { auth } from "@/lib/auth";
import { AdminService } from "@/services/admin.service";
import { errorResponse, unauthorized, forbidden } from "@/lib/errors";
import type { Role } from "@/generated/prisma/client";

// GET /api/admin/audit-log — query audit logs (admin only)
export async function GET(request: Request) {
  try {
    const session = await auth();
    if (!session?.user?.id) return unauthorized();
    if ((session.user as { role?: Role }).role !== "ADMIN") return forbidden();

    const url = new URL(request.url);
    const query = {
      page: url.searchParams.get("page") ?? "1",
      limit: url.searchParams.get("limit") ?? "50",
      action: url.searchParams.get("action") ?? undefined,
      userId: url.searchParams.get("userId") ?? undefined,
      startDate: url.searchParams.get("startDate") ?? undefined,
      endDate: url.searchParams.get("endDate") ?? undefined,
    };

    const result = await AdminService.getAuditLogs(query);
    if (!result.success) {
      return Response.json({ error: result.error.message }, { status: result.error.statusCode });
    }

    return Response.json(result.data);
  } catch (error) {
    return errorResponse(error);
  }
}
