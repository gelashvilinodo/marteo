import "server-only";

// Google-ით შესვლა (OAuth 2.0 + PKCE). Client ID საიდუმლო არ არის; Secret მხოლოდ GOOGLE_CLIENT_SECRET-შია (wrangler secret / .env.local).
// Google Cloud პროექტი marteo-517121; იქ ზუსტად ეს redirect ბმულებია დარეგისტრირებული:
//   https://marteo.ge/api/shop/auth/google/callback და http://localhost:3000/api/shop/auth/google/callback
const DEFAULT_CLIENT_ID = "842790850244-fek2mhi0rrbfd71mu227nebsp79ni473.apps.googleusercontent.com";
export const GOOGLE_STATE_COOKIE = "marteo_shop_oauth";
export const GOOGLE_COOKIE_PATH = "/api/shop/auth/google";
const CALLBACK_PATH = "/api/shop/auth/google/callback";
const LOCAL_ORIGINS = ["http://localhost:3000"];

export const googleClientId = () => process.env.GOOGLE_CLIENT_ID || DEFAULT_CLIENT_ID;

/** redirect ბმული უნდა ემთხვეოდეს Google-ში დარეგისტრირებულს: სხვა ჰოსტიდან მოსულს APP_URL-ზე ვაბრუნებთ. */
export function googleRedirectUri(request: Request): string {
    const appOrigin = new URL(process.env.APP_URL || "https://marteo.ge").origin;
    const origin = new URL(request.url).origin;
    const allowed = origin === appOrigin || (process.env.NODE_ENV === "development" && LOCAL_ORIGINS.includes(origin));
    return `${allowed ? origin : appOrigin}${CALLBACK_PATH}`;
}

export type GoogleIdentity = { sub: string; email: string; name: string | null; avatarUrl: string | null };

/** მხოლოდ Google-ის ფოტოების ჰოსტი (CSP-შიც ეს არის დაშვებული); ზომა 128px, რომ ჰედერში მკვეთრი იყოს. */
export function cleanGoogleAvatar(value: unknown): string | null {
    if (typeof value !== "string" || value.length > 1000) return null;
    try {
        const url = new URL(value);
        if (url.protocol !== "https:" || url.hostname !== "lh3.googleusercontent.com") return null;
        return url.href.replace(/=s\d+(-c)?$/, "=s128-c");
    } catch { return null; }
}

/** რეალურად დაყენებული ფოტო თუ არის. Google ფოტოს გარეშე ანგარიშსაც აძლევს ასოიან სურათს, ამიტომ People API-ით
 *  ვამოწმებთ „default“ ნიშანს. თუ People API მიუწვდომელია (არ არის ჩართული), id_token-ის ფოტოს ვიყენებთ. */
async function realGooglePhoto(accessToken: string | undefined, fallback: string | null): Promise<string | null> {
    if (!accessToken) return fallback;
    try {
        const response = await fetch("https://people.googleapis.com/v1/people/me?personFields=photos", { headers: { Authorization: `Bearer ${accessToken}` } });
        if (!response.ok) return fallback;
        const { photos = [] } = await response.json() as { photos?: { url?: string; default?: boolean; metadata?: { primary?: boolean } }[] };
        const photo = photos.find(item => item.metadata?.primary) ?? photos[0];
        if (!photo) return null;
        return photo.default ? null : cleanGoogleAvatar(photo.url);
    } catch { return fallback; }
}

/** კოდს ტოკენზე ცვლის და id_token-იდან ამოიღებს მომხმარებელს. id_token პირდაპირ Google-ის სერვერიდან მოდის (TLS),
 *  ამიტომ ხელმოწერის ცალკე შემოწმება საჭირო არ არის; aud/iss/ვადა/დადასტურებული ელფოსტა მაინც მოწმდება. */
export async function exchangeGoogleCode(code: string, verifier: string, redirectUri: string): Promise<GoogleIdentity | null> {
    const secret = process.env.GOOGLE_CLIENT_SECRET;
    if (!secret) {
        console.error("GOOGLE_CLIENT_SECRET is not configured");
        return null;
    }
    const response = await fetch("https://oauth2.googleapis.com/token", {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
            code, client_id: googleClientId(), client_secret: secret, redirect_uri: redirectUri,
            grant_type: "authorization_code", code_verifier: verifier,
        }),
    });
    if (!response.ok) {
        console.error("Google token exchange failed:", response.status);
        return null;
    }
    const { id_token: idToken, access_token: accessToken } = await response.json() as { id_token?: string; access_token?: string };
    const part = idToken?.split(".")[1];
    if (!part) return null;
    const claims = JSON.parse(Buffer.from(part, "base64url").toString("utf8")) as {
        aud?: string; iss?: string; exp?: number; sub?: string; email?: string; email_verified?: boolean; name?: string; picture?: string;
    };
    if (claims.aud !== googleClientId()) return null;
    if (claims.iss !== "https://accounts.google.com" && claims.iss !== "accounts.google.com") return null;
    if (!claims.exp || claims.exp * 1000 < Date.now()) return null;
    if (!claims.sub || !claims.email || claims.email_verified !== true) return null;
    const name = claims.name?.trim().slice(0, 120) || null;
    const avatarUrl = await realGooglePhoto(accessToken, cleanGoogleAvatar(claims.picture));
    return { sub: claims.sub, email: claims.email.trim().toLowerCase(), name, avatarUrl };
}
