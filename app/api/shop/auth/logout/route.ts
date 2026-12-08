import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { guardMutation } from "@/lib/security/mutation-request";
import { createPrismaClient } from "@/lib/prisma";
import { SHOP_SESSION_COOKIE, hashShopToken } from "@/lib/marteoshop/customer-auth";

/** marteoShop: მყიდველის გასვლა. მართეოს ბიზნეს-სესიას არ ეხება. */
async function post() {
    const token = (await cookies()).get(SHOP_SESSION_COOKIE)?.value;
    if (token && /^[a-f0-9]{64}$/.test(token)) {
        const prisma = createPrismaClient();
        try {
            await prisma.shopCustomerSession.deleteMany({ where: { tokenHash: hashShopToken(token) } });
        } catch (error) {
            console.error("Shop logout error:", error);
        } finally {
            await prisma.$disconnect().catch(() => undefined);
        }
    }
    const response = NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(SHOP_SESSION_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 0, path: "/" });
    return response;
}

export const POST = guardMutation(post, "empty");
