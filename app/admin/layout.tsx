import React from "react";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { db } from "@/lib/prisma";
import AdminTopBar from "./AdminTopBar";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (!session.user.id) {
    redirect("/home");
  }

  const roleRow = await db.user.findUnique({
    where: { id: session.user.id },
    select: { role: true },
  });

  if (roleRow?.role !== "ADMIN") {
    redirect("/home");
  }

  return (
    <div className="min-h-screen bg-[var(--color-surface-page)] transition-colors duration-300">
      <div className="p-6 md:p-10">
        <div className="max-w-6xl mx-auto space-y-6">
          <AdminTopBar />
          {children}
        </div>
      </div>
    </div>
  );
}
