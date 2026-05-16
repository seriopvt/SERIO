import NextAuth from "next-auth"
import type { Session, User as NextAuthUser } from "next-auth"
import type { JWT } from "next-auth/jwt"
import Google from "next-auth/providers/google"
import Credentials from "next-auth/providers/credentials"
import { PrismaAdapter } from "@auth/prisma-adapter"
import bcrypt from "bcryptjs"
import { db } from "@/lib/prisma"

const SESSION_MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

type SessionWithId = Session & {
  user?: NonNullable<Session["user"]> & { id?: string };
};

function getUserIdFromSignInMessage(message: unknown): string | null {
  if (!message || typeof message !== "object") return null;
  const m = message as { user?: { id?: unknown } };
  return typeof m.user?.id === "string" ? m.user.id : null;
}

function getUserIdFromSignOutMessage(message: unknown): string | null {
  if (!message || typeof message !== "object") return null;
  const m = message as {
    token?: { sub?: unknown };
    session?: { user?: { id?: unknown } };
    user?: { id?: unknown };
  };

  const candidate = m.token?.sub ?? m.session?.user?.id ?? m.user?.id;
  return typeof candidate === "string" ? candidate : null;
}

export const authOptions = {
  adapter: PrismaAdapter(db),

  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),

    Credentials({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "text" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null

        const email = credentials.email as string
        const password = credentials.password as string

        const user = await db.user.findUnique({
          where: { email },
        })

        if (!user?.password) {
          try {
            await db.usageEvent.create({
              data: {
                userId: user?.id ?? null,
                eventType: "auth_login_failed",
                success: false,
                metadata: { reason: user ? "oauth_only_or_no_password" : "user_not_found" },
              },
            })
          } catch {
            // never break login
          }
          return null
        }

        const valid = await bcrypt.compare(password, user.password)

        if (!valid) {
          try {
            await db.usageEvent.create({
              data: {
                userId: user.id,
                eventType: "auth_login_failed",
                success: false,
                metadata: { reason: "wrong_password" },
              },
            })
          } catch {
            // never break login
          }
          return null
        }

        try {
          await db.usageEvent.create({
            data: {
              userId: user.id,
              eventType: "auth_login_success",
              success: true,
            },
          })
        } catch {
          // never break login
        }

        return user
      },
    }),
  ],

  session: {
    strategy: "jwt" as const,
    maxAge: SESSION_MAX_AGE_SECONDS,
  },

  events: {
    async signIn(message: unknown) {
      const userId = getUserIdFromSignInMessage(message);
      if (!userId) return;

      const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SECONDS * 1000);
      try {
        await db.appSession.upsert({
          where: { userId },
          create: { userId, expiresAt },
          update: { expiresAt, revokedAt: null },
        });
      } catch {
        // never break sign-in
      }
    },

    async signOut(message: unknown) {
      const userId = getUserIdFromSignOutMessage(message);
      if (!userId) return;

      try {
        await db.appSession.update({
          where: { userId },
          data: { revokedAt: new Date() },
        });
      } catch {
        // never break sign-out
      }
    },
  },

  callbacks: {
    async session({ session, token }: { session: SessionWithId; token: JWT }) {
      if (token.sub && session.user) {
        session.user.id = token.sub;
      }
      if (token.name && session.user) {
        session.user.name = token.name;
      }
      return session;
    },
    async jwt({ token, user }: { token: JWT; user?: NextAuthUser | null }) {
      if (user) {
        token.sub = user.id;
        token.name = user.name;
      }
      return token;
    },
  },

  secret: process.env.AUTH_SECRET,
}



export const { handlers, auth, signIn, signOut } = NextAuth(authOptions)
