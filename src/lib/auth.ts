import NextAuth from "next-auth";
import { PrismaAdapter } from "@auth/prisma-adapter";
import GoogleProvider from "next-auth/providers/google";
import CredentialsProvider from "next-auth/providers/credentials";
import { z } from "zod";
import { prisma } from "./prisma";
import { auditLog } from "./audit";
import type { Role } from "@/generated/prisma/client";

// ASVS 2.4.1 — use argon2id (recommended by OWASP, PHC winner)
// Dynamic import: argon2 is a native Node.js module that cannot be loaded
// in Edge Runtime (middleware). Importing lazily ensures it only loads when
// these functions actually execute on the server.
export async function hashPassword(password: string): Promise<string> {
  const argon2 = await import("argon2");
  return argon2.default.hash(password, {
    type: argon2.default.argon2id,
    memoryCost: 65536, // 64 MB
    timeCost: 3, // 3 iterations
    parallelism: 4,
  });
}

export async function verifyPassword(
  hash: string,
  password: string,
): Promise<boolean> {
  const argon2 = await import("argon2");
  return argon2.default.verify(hash, password);
}

// Account lockout helpers
export async function isAccountLocked(user: {
  lockedUntil: Date | null;
}): Promise<boolean> {
  if (!user.lockedUntil) return false;
  return user.lockedUntil > new Date();
}

export async function handleFailedLogin(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return; // Do NOT reveal if user exists

  const threshold = parseInt(
    process.env.ACCOUNT_LOCKOUT_THRESHOLD || "5",
    10,
  );
  const lockoutMinutes = parseInt(
    process.env.ACCOUNT_LOCKOUT_DURATION_MINUTES || "15",
    10,
  );

  const newCount = user.failedLogins + 1;
  const updates: { failedLogins: number; lockedUntil?: Date } = {
    failedLogins: newCount,
  };

  if (newCount >= threshold) {
    updates.lockedUntil = new Date(Date.now() + lockoutMinutes * 60 * 1000);
    await auditLog({
      userId: user.id,
      action: "ACCOUNT_LOCKED",
      metadata: { failedAttempts: newCount },
    });
  }

  await prisma.user.update({ where: { id: user.id }, data: updates });
}

export async function handleSuccessfulLogin(
  userId: string,
  ip?: string,
): Promise<void> {
  await prisma.user.update({
    where: { id: userId },
    data: {
      failedLogins: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
      lastLoginIp: ip ?? null,
    },
  });
}

// PrismaAdapter maps NextAuth models to our Prisma schema.
// Our UserSession model is used as NextAuth's "Session" model.
const adapter = PrismaAdapter(prisma);

// Override the session model mapping since our table is named UserSession, not Session
if (adapter.createSession) {
  const originalCreateSession = adapter.createSession;
  adapter.createSession = async (data) => {
    const session = await prisma.userSession.create({
      data: {
        sessionToken: data.sessionToken,
        userId: data.userId,
        expires: data.expires,
      },
    });
    return session;
  };
}
if (adapter.getSessionAndUser) {
  adapter.getSessionAndUser = async (sessionToken) => {
    const session = await prisma.userSession.findUnique({
      where: { sessionToken },
      include: { user: true },
    });
    if (!session) return null;
    return {
      session: {
        sessionToken: session.sessionToken,
        userId: session.userId,
        expires: session.expires,
      },
      user: session.user,
    };
  };
}
if (adapter.updateSession) {
  adapter.updateSession = async (data) => {
    const session = await prisma.userSession.update({
      where: { sessionToken: data.sessionToken },
      data: { expires: data.expires },
    });
    return session;
  };
}
if (adapter.deleteSession) {
  adapter.deleteSession = async (sessionToken) => {
    await prisma.userSession.delete({ where: { sessionToken } });
  };
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  // Adapter is still used for Google OAuth (creates User + Account records).
  // For Credentials, the user already exists in the DB — JWT handles the session.
  adapter,
  session: {
    // JWT strategy is required for CredentialsProvider in NextAuth v5.
    // Database strategy does NOT create sessions for Credentials logins.
    // The JWT is still httpOnly + secure + sameSite:lax (ASVS 3.4.x compliant).
    strategy: "jwt",
    maxAge:
      parseInt(process.env.SESSION_MAX_AGE_HOURS || "24", 10) * 60 * 60,
  },
  cookies: {
    sessionToken: {
      options: {
        httpOnly: true, // ASVS 3.4.2 — no JS access to session cookie
        secure: process.env.NODE_ENV === "production", // ASVS 3.4.1
        sameSite: "lax", // ASVS 3.4.3
        path: "/",
      },
    },
  },
  providers: [
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID || "",
      clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
      authorization: {
        params: {
          prompt: "consent",
          access_type: "offline",
          response_type: "code",
        },
      },
    }),
    CredentialsProvider({
      name: "credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = z
          .object({
            email: z.string().email(),
            password: z.string().min(1),
          })
          .safeParse(credentials);

        if (!parsed.success) return null;

        const user = await prisma.user.findUnique({
          where: { email: parsed.data.email },
        });

        // ASVS 2.2.2 — generic rejection (don't reveal if user exists)
        if (!user?.hashedPassword) return null;
        if (!user.isActive) return null;
        if (await isAccountLocked(user)) return null;

        const valid = await verifyPassword(
          user.hashedPassword,
          parsed.data.password,
        );
        if (!valid) {
          await handleFailedLogin(parsed.data.email);
          await auditLog({
            action: "LOGIN_FAILED",
            metadata: { email: parsed.data.email, reason: "invalid_password" },
          });
          return null;
        }

        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      // On initial sign-in, `user` is the object returned by authorize() or the DB user from OAuth.
      // Store id and role in the JWT so they're available in the session callback.
      if (user) {
        token.id = user.id;
        token.role = (user as { role?: Role }).role;
      }
      return token;
    },
    async session({ session, token }) {
      // Populate session.user from the JWT token
      if (token.id) {
        session.user.id = token.id as string;
        (session.user as { role?: Role }).role = token.role as Role;
      }
      return session;
    },
    async signIn({ user }) {
      // Deactivated users cannot sign in
      if (user.id) {
        const dbUser = await prisma.user.findUnique({
          where: { id: user.id },
        });
        if (dbUser && !dbUser.isActive) return false;
      }
      return true;
    },
  },
  events: {
    async signIn({ user, account }) {
      if (user.id) {
        await handleSuccessfulLogin(user.id);
        await auditLog({ userId: user.id, action: "LOGIN_SUCCESS" });

        // Set acceptedTermsAt for new OAuth signups (implicit consent via registration page text)
        if (account?.provider === "google") {
          const dbUser = await prisma.user.findUnique({
            where: { id: user.id },
            select: { acceptedTermsAt: true },
          });
          if (dbUser && !dbUser.acceptedTermsAt) {
            await prisma.user.update({
              where: { id: user.id },
              data: { acceptedTermsAt: new Date() },
            });
          }
        }
      }
    },
    async signOut(message) {
      if ("token" in message && message.token) {
        await auditLog({
          userId: message.token.id as string | undefined,
          action: "LOGOUT",
        });
      }
    },
  },
  pages: {
    signIn: "/login",
    error: "/login", // Don't expose default NextAuth error page
  },
});
