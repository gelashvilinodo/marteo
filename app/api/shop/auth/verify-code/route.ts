import { NextResponse } from "next/server";
import { createHash, timingSafeEqual } from "crypto";
import { guardMutation } from "@/lib/security/mutation-request";
import { rateLimitResponse, requestIp, reserveLimits } from "@/lib/security/rate-limit";
import { createPrismaClient } from "@/lib/prisma";
import { normalizeShopEmail, shopPreviewHidden, startShopSession } from "@/lib/marteoshop/customer-auth";

const MAX_ATTEMPTS = 5;
const noStore = { "Cache-Control": "no-store" };
const fail = (error: string, status = 400) => NextResponse.json({ error }, { status, headers: noStore });

/** marteoShop: ელფოსტის კოდის შემოწმება → მყიდველის ანგარიში (თუ ჯერ არ აქვს) და სესია. */
async function post(request: Request) {
    const hidden = await shopPreviewHidden();
    if (hidden) return hidden;
    const body = await request.json() as { email?: unknown; code?: unknown };
    const email = normalizeShopEmail(body.email);
    const code = typeof body.code === "string" ? body.code.replace(/\s/g, "") : "";
    if (!email || !/^\d{6}$/.test(code)) return fail("ჩაწერეთ ელფოსტაზე მიღებული 6-ნიშნა კოდი.");

    const prisma = createPrismaClient();
    try {
        await reserveLimits(prisma, [{ scope: "shop-verify-ip", identity: requestIp(request), maximum: 60, seconds: 600 }]);
        const token = await prisma.shopLoginCode.findFirst({
            where: { email, usedAt: null },
            orderBy: [{ createdAt: "desc" }, { id: "desc" }],
            select: { id: true, codeHash: true, attempts: true, expiresAt: true },
        });
        if (!token || token.expiresAt <= new Date() || token.attempts >= MAX_ATTEMPTS) {
            return fail("კოდს ვადა გაუვიდა ან ბევრჯერ შეიყვანეთ არასწორად. მოითხოვეთ ახალი კოდი.");
        }
        const given = Buffer.from(createHash("sha256").update(`${email}:${code}`).digest("hex"));
        if (!timingSafeEqual(given, Buffer.from(token.codeHash))) {
            await prisma.shopLoginCode.update({ where: { id: token.id }, data: { attempts: { increment: 1 } } });
            const left = MAX_ATTEMPTS - token.attempts - 1;
            return fail(left > 0 ? `კოდი არასწორია. დარჩა ${left} ცდა.` : "კოდი არასწორია. მოითხოვეთ ახალი კოდი.");
        }
        // კოდი ერთხელ გამოიყენება: ერთდროული ორი მოთხოვნიდან მხოლოდ ერთი გადის.
        const consumed = await prisma.shopLoginCode.updateMany({ where: { id: token.id, usedAt: null }, data: { usedAt: new Date() } });
        if (consumed.count !== 1) return fail("კოდი უკვე გამოყენებულია. მოითხოვეთ ახალი კოდი.");

        const customer = await prisma.shopCustomer.upsert({
            where: { email },
            create: { email },
            update: { lastLoginAt: new Date() },
            select: { id: true, email: true, name: true, avatarUrl: true },
        });
        const response = NextResponse.json({ customer: { email: customer.email, name: customer.name, avatarUrl: customer.avatarUrl } }, { headers: noStore });
        await startShopSession(prisma, customer.id, response);
        return response;
    } catch (error) {
        const limited = rateLimitResponse(error);
        if (limited) return limited;
        console.error("Shop verify code error:", error);
        return fail("შესვლა ვერ მოხერხდა. სცადეთ ხელახლა.", 500);
    } finally {
        await prisma.$disconnect().catch(() => undefined);
    }
}

export const POST = guardMutation(post, "json");
