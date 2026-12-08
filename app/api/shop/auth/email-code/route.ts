import { NextResponse } from "next/server";
import { createHash, randomInt } from "crypto";
import { guardMutation } from "@/lib/security/mutation-request";
import { rateLimitResponse, requestIp, reserveLimits } from "@/lib/security/rate-limit";
import { createPrismaClient } from "@/lib/prisma";
import { sendShopLoginEmail } from "@/lib/email";
import { normalizeShopEmail, shopPreviewHidden } from "@/lib/marteoshop/customer-auth";

const COOLDOWN_SECONDS = 60;
const CODE_LIFETIME_MS = 10 * 60 * 1000;
const noStore = { "Cache-Control": "no-store" };

/** marteoShop: ელფოსტაზე შესვლის კოდის გაგზავნა. ანგარიში ჯერ არ იქმნება — მხოლოდ სწორი კოდის შემდეგ. */
async function post(request: Request) {
    const hidden = await shopPreviewHidden();
    if (hidden) return hidden;
    const body = await request.json() as { email?: unknown };
    const email = normalizeShopEmail(body.email);
    if (!email) return NextResponse.json({ error: "ჩაწერეთ სწორი ელფოსტა." }, { status: 400, headers: noStore });

    const prisma = createPrismaClient();
    try {
        await reserveLimits(prisma, [
            { scope: "shop-code-ip", identity: requestIp(request), maximum: 20, seconds: 600 },
            { scope: "shop-code-email", identity: email, maximum: 8, seconds: 3600 },
        ]);
        const latest = await prisma.shopLoginCode.findFirst({ where: { email }, orderBy: { createdAt: "desc" }, select: { createdAt: true } });
        const waited = latest ? (Date.now() - latest.createdAt.getTime()) / 1000 : Infinity;
        if (waited < COOLDOWN_SECONDS) {
            const retryAfter = Math.ceil(COOLDOWN_SECONDS - waited);
            return NextResponse.json({ error: `ახალი კოდის მოთხოვნა შეგიძლიათ ${retryAfter} წამში.`, retryAfter }, { status: 429, headers: { ...noStore, "Retry-After": String(retryAfter) } });
        }

        const code = randomInt(100000, 1000000).toString();
        // წინა კოდები აღარ მოქმედებს: ძალაშია მხოლოდ ბოლო.
        await prisma.shopLoginCode.updateMany({ where: { email, usedAt: null }, data: { usedAt: new Date() } });
        const row = await prisma.shopLoginCode.create({
            data: { email, codeHash: createHash("sha256").update(`${email}:${code}`).digest("hex"), expiresAt: new Date(Date.now() + CODE_LIFETIME_MS) },
            select: { id: true },
        });
        try {
            await sendShopLoginEmail({ to: email, code });
        } catch (error) {
            await prisma.shopLoginCode.update({ where: { id: row.id }, data: { usedAt: new Date() } }).catch(() => undefined);
            const limited = rateLimitResponse(error);
            if (limited) return limited;
            console.error("Shop login email failed");
            return NextResponse.json({ error: "კოდის გაგზავნა ვერ მოხერხდა. სცადეთ ხელახლა." }, { status: 502, headers: noStore });
        }
        return NextResponse.json({ ok: true, retryAfter: COOLDOWN_SECONDS }, { headers: noStore });
    } catch (error) {
        const limited = rateLimitResponse(error);
        if (limited) return limited;
        console.error("Shop email code error:", error);
        return NextResponse.json({ error: "კოდის გაგზავნა ვერ მოხერხდა. სცადეთ ხელახლა." }, { status: 500, headers: noStore });
    } finally {
        await prisma.$disconnect().catch(() => undefined);
    }
}

export const POST = guardMutation(post, "json");
