import "server-only";
import { createHash, randomBytes } from "crypto";
import { cookies } from "next/headers";
import { cache } from "react";
import { NextResponse } from "next/server";
import { createPrismaClient } from "@/lib/prisma";
import { getAdminUser } from "@/lib/admin/authorization";

// marteoShop-ის მყიდველის სესია: მართეოს ბიზნეს-სესიისგან (marteo_session) სრულიად ცალკეა.
export const SHOP_SESSION_COOKIE = "marteo_shop_session";
const SESSION_DAYS = 60;

export type ShopCustomer = { id: string; email: string; name: string | null; avatarUrl: string | null };

export const hashShopToken = (token: string) => createHash("sha256").update(`marteo-shop:${token}`).digest("hex");

export function normalizeShopEmail(value: unknown): string | null {
    if (typeof value !== "string") return null;
    const email = value.trim().toLowerCase();
    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return null;
    return email;
}

/** მაღაზია ჯერ მხოლოდ ადმინს უჩანს: სხვისთვის მყიდველის API-ც არ არსებობს (404). */
export async function shopPreviewHidden(): Promise<Response | null> {
    if (await getAdminUser()) return null;
    return NextResponse.json({ error: "ვერ მოიძებნა." }, { status: 404, headers: { "Cache-Control": "private, no-store" } });
}

/** შესული მყიდველი ან null. ვადაგასული სესია უბრალოდ არ ითვლება (წაშლა შესვლა/გასვლისას ხდება). */
export const getShopCustomer = cache(async (): Promise<ShopCustomer | null> => {
    const token = (await cookies()).get(SHOP_SESSION_COOKIE)?.value;
    if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
    const prisma = createPrismaClient();
    try {
        const session = await prisma.shopCustomerSession.findUnique({
            where: { tokenHash: hashShopToken(token) },
            select: { expiresAt: true, customer: { select: { id: true, email: true, name: true, avatarUrl: true } } },
        });
        if (!session || session.expiresAt <= new Date()) return null;
        return session.customer;
    } finally {
        await prisma.$disconnect().catch(() => undefined);
    }
});

/** ახალი სესია მყიდველისთვის; ამავდროულად ამ მყიდველის ვადაგასულ სესიებს შლის. ქუქის პასუხზე სვამს. */
export async function startShopSession(prisma: ReturnType<typeof createPrismaClient>, customerId: string, response: NextResponse) {
    const token = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
    await prisma.shopCustomerSession.deleteMany({ where: { customerId, expiresAt: { lte: new Date() } } });
    await prisma.shopCustomerSession.create({ data: { customerId, tokenHash: hashShopToken(token), expiresAt } });
    response.cookies.set(SHOP_SESSION_COOKIE, token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        expires: expiresAt,
        path: "/",
    });
}

/** შესვლის შემდეგ დასაბრუნებელი მისამართი: მხოლოდ მაღაზიის შიდა გვერდი. */
export function safeShopNext(value: unknown): string {
    if (typeof value !== "string" || value.length > 500) return "/shop";
    if (!/^\/shop(?:[/?#]|$)/.test(value) || value.includes("\\") || value.startsWith("//")) return "/shop";
    return value;
}
