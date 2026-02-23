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

    const result = await UserService.exportData(session.user.id);
    if (!result.success) {
      return Response.json(
        { error: result.error.message },
        { status: result.error.statusCode },
      );
    }

    const json = JSON.stringify(result.data, null, 2);

    return new Response(json, {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="assistflow-export-${new Date().toISOString().split("T")[0]}.json"`,
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}
