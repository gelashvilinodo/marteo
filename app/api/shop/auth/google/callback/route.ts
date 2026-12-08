import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { timingSafeEqual } from "crypto";
import { createPrismaClient } from "@/lib/prisma";
import { safeShopNext, shopPreviewHidden, startShopSession } from "@/lib/marteoshop/customer-auth";
import { GOOGLE_COOKIE_PATH, GOOGLE_STATE_COOKIE, exchangeGoogleCode, googleRedirectUri } from "@/lib/marteoshop/google-auth";

type Pending = { state: string; verifier: string; next: string };

function readPending(raw: string | undefined): Pending | null {
    if (!raw || raw.length > 1000) return null;
    try {
        const value = JSON.parse(Buffer.from(raw, "base64url").toString("utf8")) as Partial<Pending>;
        if (typeof value.state !== "string" || typeof value.verifier !== "string") return null;
        return { state: value.state, verifier: value.verifier, next: safeShopNext(value.next) };
    } catch { return null; }
}

const sameText = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Google-იდან დაბრუნება: state-ის შემოწმება → კოდის გაცვლა → მყიდველი (Google ID-ით ან ელფოსტით) → სესია → უკან იმავე გვერდზე. */
export async function GET(request: Request) {
    const hidden = await shopPreviewHidden();
    if (hidden) return hidden;
    const params = new URL(request.url).searchParams;
    const pending = readPending((await cookies()).get(GOOGLE_STATE_COOKIE)?.value);
    const origin = new URL(googleRedirectUri(request)).origin;
    const back = (path: string, failed: boolean) => {
        const target = new URL(path, origin);
        if (failed) target.searchParams.set("shopLogin", "failed");
        const response = NextResponse.redirect(target, { headers: { "Cache-Control": "no-store" } });
        response.cookies.set(GOOGLE_STATE_COOKIE, "", { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 0, path: GOOGLE_COOKIE_PATH });
        return response;
    };

    if (!pending) return back("/shop", true);
    // მომხმარებელმა Google-ის ფანჯარაში გააუქმა: უბრალოდ ვბრუნდებით, შეცდომის გარეშე.
    if (params.get("error") === "access_denied") return back(pending.next, false);
    const code = params.get("code");
    const state = params.get("state");
    if (!code || !state || !sameText(state, pending.state)) return back(pending.next, true);

    const identity = await exchangeGoogleCode(code, pending.verifier, googleRedirectUri(request)).catch(error => {
        console.error("Google sign-in error:", error);
        return null;
    });
    if (!identity) return back(pending.next, true);

    const prisma = createPrismaClient();
    try {
        const select = { id: true, name: true } as const;
        let customer = await prisma.shopCustomer.findUnique({ where: { googleSub: identity.sub }, select });
        if (customer) {
            await prisma.shopCustomer.update({ where: { id: customer.id }, data: { lastLoginAt: new Date(), avatarUrl: identity.avatarUrl, ...(customer.name ? {} : { name: identity.name }) } });
        } else {
            // ფოტო ყოველ შესვლაზე ახლდება (Google-ში შეცვლილი ან წაშლილი ფოტოც აისახება).
            // იგივე ელფოსტით კოდით შესული მყიდველი: Google ამ ანგარიშს უკავშირდება (ელფოსტა Google-მა დაადასტურა).
            customer = await prisma.shopCustomer.upsert({
                where: { email: identity.email },
                create: { email: identity.email, name: identity.name, googleSub: identity.sub, avatarUrl: identity.avatarUrl },
                update: { googleSub: identity.sub, avatarUrl: identity.avatarUrl, lastLoginAt: new Date() },
                select,
            });
            if (!customer.name && identity.name) await prisma.shopCustomer.update({ where: { id: customer.id }, data: { name: identity.name } });
        }
        const response = back(pending.next, false);
        await startShopSession(prisma, customer.id, response);
        return response;
    } catch (error) {
        console.error("Google sign-in save error:", error);
        return back(pending.next, true);
    } finally {
        await prisma.$disconnect().catch(() => undefined);
    }
}
