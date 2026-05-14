import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "@/lib/prisma";

export async function POST(req: Request) {
  try {
    const { name, email, password } = await req.json();

    if (!name || !email || !password) {
      try {
        await db.usageEvent.create({
          data: {
            userId: null,
            eventType: "auth_signup_failed",
            success: false,
            metadata: { reason: "missing_fields" },
          },
        });
      } catch {
        // never break signup
      }
      return NextResponse.json(
        { message: "Name, email, and password are required." },
        { status: 400 }
      );
    }

    if (password.length < 8) {
      try {
        await db.usageEvent.create({
          data: {
            userId: null,
            eventType: "auth_signup_failed",
            success: false,
            metadata: { reason: "password_too_short" },
          },
        });
      } catch {
        // never break signup
      }
      return NextResponse.json(
        { message: "Password must be at least 8 characters." },
        { status: 400 }
      );
    }

    // Check if user already exists
    const existingUser = await db.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      try {
        await db.usageEvent.create({
          data: {
            userId: existingUser.id,
            eventType: "auth_signup_failed",
            success: false,
            metadata: { reason: "duplicate_email" },
          },
        });
      } catch {
        // never break signup
      }
      return NextResponse.json(
        { message: "An account with this email already exists." },
        { status: 409 }
      );
    }

    // Hash password and create user
    const hashedPassword = await bcrypt.hash(password, 12);

    const createdUser = await db.user.create({
      data: {
        name,
        email,
        password: hashedPassword,
      },
      select: {
        id: true,
      },
    });

    try {
      await db.usageEvent.create({
        data: {
          userId: createdUser.id,
          eventType: "auth_signup_success",
          success: true,
        },
      });
    } catch {
      // never break signup
    }

    return NextResponse.json(
      { message: "Account created successfully." },
      { status: 201 }
    );
  } catch (error) {
    console.error("Registration error:", error);

    try {
      await db.usageEvent.create({
        data: {
          userId: null,
          eventType: "auth_signup_failed",
          success: false,
          metadata: { reason: "unexpected" },
        },
      });
    } catch {
      // never break signup
    }

    return NextResponse.json(
      { message: "Something went wrong. Please try again." },
      { status: 500 }
    );
  }
}
