import { z } from "zod";

// OWASP ASVS 2.1.1 — minimum 12 characters, max 128
export const passwordSchema = z
  .string()
  .min(12, "Password must be at least 12 characters")
  .max(128, "Password must be at most 128 characters")
  .refine(
    (pw) => /[a-z]/.test(pw) && /[A-Z]/.test(pw) && /[0-9]/.test(pw),
    "Password must contain lowercase, uppercase, and a number",
  );

export const registerSchema = z.object({
  name: z
    .string()
    .min(1, "Name is required")
    .max(100)
    .transform((s) => s.trim()),
  email: z.string().email("Invalid email").max(254).toLowerCase().trim(),
  password: passwordSchema,
  acceptedTerms: z.literal(true, {
    error: "You must accept the Terms of Service and Privacy Policy",
  }),
});

export const loginSchema = z.object({
  email: z.string().email("Invalid email").max(254).toLowerCase().trim(),
  password: z.string().min(1, "Password is required").max(128),
});

export const forgotPasswordSchema = z.object({
  email: z.string().email("Invalid email").max(254).toLowerCase().trim(),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1),
  password: passwordSchema,
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: passwordSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
