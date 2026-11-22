import { guardMutation } from "@/lib/security/mutation-request";
import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import bcrypt from "bcryptjs";

import { createPrismaClient } from "@/lib/prisma";

import { reserveLimits, requestIp, rateLimitResponse } from "@/lib/security/rate-limit";
import { enforceTeamLimitsFor } from "@/lib/business/team-manage";
import { isConnectionError } from "@/lib/database/connection-retry";

const SESSION_DURATION_DAYS = 30;
// Match registration's bcrypt cost even when an account does not exist.
const DUMMY_PASSWORD_HASH = "$2b$12$mcKp3BjwNCDbYmxmx/w/CuwumeMqzXCsU3YgwFrypd92wS98D2AEW";

function hashSessionToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

async function post(request: Request) {
  let prisma: ReturnType<typeof createPrismaClient> | undefined;
  try {
    prisma = createPrismaClient();
    const body = (await request.json()) as {
      email?: unknown;
      password?: unknown;
    };

    const email =
      typeof body.email === "string" ? normalizeEmail(body.email) : "";

    const password =
      typeof body.password === "string" ? body.password : "";

    if (!email || !password) {
      return NextResponse.json(
        {
          error: "ელფოსტა და პაროლი აუცილებელია.",
        },
        { status: 400 }
      );
    }

    await reserveLimits(prisma, [
      { scope: "login-ip", identity: requestIp(request), maximum: 60, seconds: 600 },
      { scope: "login-account", identity: email, maximum: 20, seconds: 600 },
      { scope: "login-pair", identity: `${requestIp(request)}:${email}`, maximum: 5, seconds: 60 },
    ]);

    const user = await prisma.user.findUnique({
      where: {
        email,
      },
      select: {
        id: true,
        email: true,
        password: true,
        status: true,
        emailVerifiedAt: true,
      },
    });

    const passwordValid = await bcrypt.compare(
      password,
      user?.password ?? DUMMY_PASSWORD_HASH
    );

    if (!user || !passwordValid) {
      return NextResponse.json(
        {
          error: "ელფოსტა ან პაროლი არასწორია.",
        },
        { status: 401 }
      );
    }

    // რეგისტრაცია ვერიფიკაციის შუაში შეჩერდა: მომხმარებელი მას თავიდან გადის იმავე ელფოსტით
    // (register დაუდასტურებელ ჩანაწერს ანაცვლებს). კოდი მხოლოდ სწორი პაროლის შემდეგ ჩანს.
    if (user.status === "PENDING_VERIFICATION") {
      return NextResponse.json(
        {
          error: "რეგისტრაცია ბოლომდე არ დასრულებულა. დაასრულეთ ის იმავე ელფოსტით - ახალ კოდებს გამოგიგზავნით.",
          code: "REGISTRATION_INCOMPLETE",
        },
        { status: 403 }
      );
    }

    // ACTIVE is reached only after registration verifies the phone. Invited
    // team members confirm their email through the invite and skip the phone.
    if (
      user.status !== "ACTIVE" ||
      !user.emailVerifiedAt
    ) {
      return NextResponse.json(
        {
          error: "ანგარიშის გამოყენებამდე საჭიროა ელფოსტისა და ტელეფონის დადასტურება.",
        },
        { status: 403 }
      );
    }

    // ვადაგასული გეგმა ლიმიტებს ამცირებს: შესვლისას წევრობები სწორდება.
    const businessIds = await prisma.businessMembership.findMany({ where: { userId: user.id }, select: { businessId: true } });
    await enforceTeamLimitsFor(prisma, businessIds.map(row => row.businessId));

    const sessionToken = randomBytes(32).toString("hex");
    const tokenHash = hashSessionToken(sessionToken);

    const expiresAt = new Date(
      Date.now() + SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000
    );

    await prisma.session.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const response = NextResponse.json(
      {
        message: "წარმატებით შეხვედით ანგარიშში.",
        userId: user.id,
      },
      { status: 200 }
    );

    response.cookies.set("marteo_session", sessionToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      expires: expiresAt,
      path: "/",
    });

    return response;
  } catch (error) {
    const limited = rateLimitResponse(error);
    if (limited) return limited;
    console.error("Login error:", error);

    // ბაზასთან კავშირი წამიერად გაწყდა: მომხმარებელმა უნდა იცოდეს, რომ ხელახლა ცდა უშველის.
    if (isConnectionError(error)) {
      return NextResponse.json(
        {
          error: "სერვერთან კავშირი დროებით შეფერხდა. სცადეთ ხელახლა რამდენიმე წამში.",
        },
        { status: 503, headers: { "Retry-After": "5", "Cache-Control": "no-store" } }
      );
    }

    return NextResponse.json(
      {
        error: "სისტემაში შესვლისას დაფიქსირდა შეცდომა.",
      },
      { status: 500 }
    );
  } finally {
    // გაწყვეტილ კავშირზე გათიშვაც ვარდება; ეს პასუხს არ უნდა ჩაანაცვლებდეს.
    await prisma?.$disconnect().catch(() => undefined);
  }
}
export const POST = guardMutation(post, "json");
