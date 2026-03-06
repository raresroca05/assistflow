import crypto from "node:crypto";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword, isAccountLocked } from "@/lib/auth";
import { auditLog } from "@/lib/audit";
import { UserRepository } from "@/repositories/user.repository";
import { BaseService, type Result } from "./base.service";
import {
  registerSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  type RegisterInput,
  type ForgotPasswordInput,
  type ResetPasswordInput,
  type ChangePasswordInput,
} from "@/schemas/auth.schema";

class AuthServiceClass extends BaseService {
  /**
   * Register a new user with email + password.
   * ASVS 2.2.2 — if the email is already taken, return a GENERIC success message
   * to prevent user enumeration.
   */
  async register(
    input: RegisterInput,
  ): Promise<Result<{ userId: string }>> {
    const parsed = registerSchema.safeParse(input);
    if (!parsed.success) {
      return this.fail(parsed.error.issues[0].message);
    }

    const { name, email, password } = parsed.data;

    // Check if email already exists — but DON'T reveal this to the user
    const existing = await UserRepository.findByEmail(email);
    if (existing) {
      // Log the attempt but return a generic "success" to prevent enumeration
      await auditLog({
        action: "REGISTER_DUPLICATE_EMAIL",
        metadata: { email },
      });
      // Return success-like response — the page will show a generic message
      return this.ok({ userId: "withheld" });
    }

    const hashedPassword = await hashPassword(password);

    const user = await UserRepository.create({
      name,
      email,
      hashedPassword,
      acceptedTermsAt: new Date(),
    });

    await auditLog({
      userId: user.id,
      action: "REGISTER",
      metadata: { email },
    });

    return this.ok({ userId: user.id });
  }

  /**
   * Request a password reset email.
   * ASVS 2.2.2 — always show the same message regardless of whether the email exists.
   */
  async forgotPassword(
    input: ForgotPasswordInput,
  ): Promise<Result<{ message: string }>> {
    const parsed = forgotPasswordSchema.safeParse(input);
    if (!parsed.success) {
      return this.fail(parsed.error.issues[0].message);
    }

    const { email } = parsed.data;
    const user = await UserRepository.findByEmail(email);

    // Always return same message (ASVS 2.2.2)
    const genericMessage =
      "If an account with that email exists, we've sent a password reset link.";

    if (!user || !user.isActive) {
      return this.ok({ message: genericMessage });
    }

    // Generate a secure token
    const token = crypto.randomBytes(32).toString("hex");
    const expires = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

    // Delete any existing tokens for this email first
    await prisma.passwordResetToken.deleteMany({ where: { email } });

    await prisma.passwordResetToken.create({
      data: { email, token, expires },
    });

    await auditLog({
      userId: user.id,
      action: "PASSWORD_RESET_REQUESTED",
      metadata: { email },
    });

    // TODO: Send email with reset link (email service not yet integrated)
    // For now, log the token in development
    if (process.env.NODE_ENV === "development") {
      console.log(`[DEV] Password reset token for ${email}: ${token}`);
    }

    return this.ok({ message: genericMessage });
  }

  /**
   * Reset password using a valid token.
   */
  async resetPassword(
    input: ResetPasswordInput,
  ): Promise<Result<{ message: string }>> {
    const parsed = resetPasswordSchema.safeParse(input);
    if (!parsed.success) {
      return this.fail(parsed.error.issues[0].message);
    }

    const { token, password } = parsed.data;

    const resetToken = await prisma.passwordResetToken.findUnique({
      where: { token },
    });

    if (!resetToken || resetToken.used || resetToken.expires < new Date()) {
      return this.fail(
        "This password reset link is invalid or has expired.",
        400,
      );
    }

    const user = await UserRepository.findByEmail(resetToken.email);
    if (!user) {
      return this.fail(
        "This password reset link is invalid or has expired.",
        400,
      );
    }

    const hashedPassword = await hashPassword(password);

    // Update password + mark token as used in a transaction
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          hashedPassword,
          passwordChangedAt: new Date(),
          failedLogins: 0,
          lockedUntil: null,
        },
      }),
      prisma.passwordResetToken.update({
        where: { id: resetToken.id },
        data: { used: true },
      }),
      // Invalidate all existing sessions (force re-login)
      prisma.userSession.deleteMany({ where: { userId: user.id } }),
    ]);

    await auditLog({
      userId: user.id,
      action: "PASSWORD_RESET_COMPLETED",
    });

    return this.ok({
      message: "Your password has been reset. You can now sign in.",
    });
  }

  /**
   * Change password for an authenticated user.
   * Requires current password verification.
   */
  async changePassword(
    userId: string,
    input: ChangePasswordInput,
  ): Promise<Result<{ message: string }>> {
    const parsed = changePasswordSchema.safeParse(input);
    if (!parsed.success) {
      return this.fail(parsed.error.issues[0].message);
    }

    const { currentPassword, newPassword } = parsed.data;

    const user = await UserRepository.findById(userId);
    if (!user || !user.hashedPassword) {
      return this.fail("Unable to change password.", 400);
    }

    if (await isAccountLocked(user)) {
      return this.fail("Account is temporarily locked. Try again later.", 423);
    }

    const valid = await verifyPassword(user.hashedPassword, currentPassword);
    if (!valid) {
      return this.fail("Current password is incorrect.", 400);
    }

    const hashedPassword = await hashPassword(newPassword);

    await prisma.$transaction([
      prisma.user.update({
        where: { id: userId },
        data: { hashedPassword, passwordChangedAt: new Date() },
      }),
      // Invalidate all sessions except current (handled by caller)
      // Caller should re-authenticate after this
    ]);

    await auditLog({
      userId,
      action: "PASSWORD_CHANGED",
    });

    return this.ok({ message: "Password changed successfully." });
  }
}

export const AuthService = new AuthServiceClass();
