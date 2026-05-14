import Google from "next-auth/providers/google"
import Credentials from "next-auth/providers/credentials"
import type { NextAuthConfig } from "next-auth"
import type { Session, User as NextAuthUser } from "next-auth"
import type { JWT } from "next-auth/jwt"

// This file contains the auth configuration that is safe to use in Edge Runtime
// (middleware). It does NOT import Prisma or any Node.js-only modules.

export const authConfig = {
  providers: [
    Google({
      clientId: process.env.GOOGLE_CLIENT_ID!,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
    }),

    Credentials({
      name: "Credentials",
      credentials: {
        email: {},
        password: {},
      },
      // authorize is only called server-side, but we need a placeholder here
      // The actual authorize logic is in auth.ts
      authorize: () => null,
    }),
  ],

  session: {
    strategy: "jwt" as const,
    maxAge: 30 * 24 * 60 * 60,
  },

  callbacks: {
    async session({ session, token }: { session: Session & { user?: { id?: string; name?: string | null } }; token: JWT }) {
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
} satisfies NextAuthConfig

