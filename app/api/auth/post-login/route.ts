import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { db } from "@/lib/prisma";

export async function GET(req: Request) {
  const session = await auth();
  const userId = session?.user?.id;

  if (!userId) {
    return NextResponse.redirect(new URL("/login", req.url));
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });

  const destination = user?.role === "ADMIN" ? "/admin" : "/home";
  return NextResponse.redirect(new URL(destination, req.url));
}
