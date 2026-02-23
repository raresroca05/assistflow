import { auth } from "@/lib/auth";
import { UserService } from "@/services/user.service";
import { verifyPassword } from "@/lib/auth";
import { UserRepository } from "@/repositories/user.repository";
import { applyRateLimit } from "@/lib/with-rate-limit";
import { errorResponse, unauthorized } from "@/lib/errors";

// DELETE account (requires password confirmation for credentials users)
export async function DELETE(request: Request) {
  try {
    const limited = await applyRateLimit();
    if (limited) return limited;

    const session = await auth();
    if (!session?.user?.id) return unauthorized();

    const body = await request.json().catch(() => ({}));

    // If user has a password, require confirmation
    const user = await UserRepository.findById(session.user.id);
    if (!user) return unauthorized();

    if (user.hashedPassword) {
      const password = (body as { password?: string }).password;
      if (!password) {
        return Response.json(
          { error: "Password confirmation required." },
          { status: 400 },
        );
      }
      const valid = await verifyPassword(user.hashedPassword, password);
      if (!valid) {
        return Response.json(
          { error: "Incorrect password." },
          { status: 400 },
        );
      }
    }

    const result = await UserService.deleteAccount(session.user.id);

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
