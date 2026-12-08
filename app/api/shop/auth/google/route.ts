import { NextResponse } from "next/server";
import { createHash, randomBytes } from "crypto";
import { safeShopNext, shopPreviewHidden } from "@/lib/marteoshop/customer-auth";
import { GOOGLE_COOKIE_PATH, GOOGLE_STATE_COOKIE, googleClientId, googleRedirectUri } from "@/lib/marteoshop/google-auth";

/** marteoShop: „Google-ით გაგრძელება“ → Google-ის შესვლის გვერდი. state და PKCE ქუქიში ინახება 10 წუთით. */
export async function GET(request: Request) {
    const hidden = await shopPreviewHidden();
    if (hidden) return hidden;
    const next = safeShopNext(new URL(request.url).searchParams.get("next"));
    const state = randomBytes(24).toString("base64url");
    const verifier = randomBytes(48).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");

    const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
    url.search = new URLSearchParams({
        client_id: googleClientId(),
        redirect_uri: googleRedirectUri(request),
        response_type: "code",
        scope: "openid email profile",
        state,
        code_challenge: challenge,
        code_challenge_method: "S256",
        prompt: "select_account",
    }).toString();

    const response = NextResponse.redirect(url, { headers: { "Cache-Control": "no-store" } });
    response.cookies.set(GOOGLE_STATE_COOKIE, Buffer.from(JSON.stringify({ state, verifier, next })).toString("base64url"), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 600,
        path: GOOGLE_COOKIE_PATH,
    });
    return response;
}
