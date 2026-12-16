import "server-only";
import type { createPrismaClient } from "@/lib/prisma";

type Prisma = ReturnType<typeof createPrismaClient>;

// ქართულის ლათინური ტრანსლიტერაცია (ეროვნული სისტემა, აპოსტროფების გარეშე), ბმულისთვის.
const GEORGIAN: Record<string, string> = {
    ა: "a", ბ: "b", გ: "g", დ: "d", ე: "e", ვ: "v", ზ: "z", თ: "t", ი: "i", კ: "k", ლ: "l", მ: "m", ნ: "n", ო: "o",
    პ: "p", ჟ: "zh", რ: "r", ს: "s", ტ: "t", უ: "u", ფ: "p", ქ: "k", ღ: "gh", ყ: "q", შ: "sh", ჩ: "ch", ც: "ts",
    ძ: "dz", წ: "ts", ჭ: "ch", ხ: "kh", ჯ: "j", ჰ: "h",
};
const MAX_LENGTH = 40;
// /shop-ის ქვეგვერდები და მომავლისთვის დაკავებული სახელები: მაღაზია ამ მისამართს ვერ მიიღებს.
const RESERVED = new Set(["p", "s", "all", "shop", "shops", "cart", "saved", "favorites", "favourites", "checkout", "order", "orders", "search", "category", "categories",
    "account", "login", "register", "api", "admin", "help", "about", "marteo", "marteoshop"]);

export const isShopSlug = (value: unknown): value is string =>
    typeof value === "string" && value.length <= 48 && /^[a-z0-9]+(-[a-z0-9]+)*$/.test(value);

/** „ჩემი ბიზნესი“ → „chemi-biznesi“. სხვა დამწერლობის ასოები იშლება. */
export function slugFromName(name: string) {
    // NFKD + ნიშნების წაშლა: „é“ → „e“, „ñ“ → „n“.
    const plain = name.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
    const latin = Array.from(plain, letter => GEORGIAN[letter] ?? letter).join("");
    const slug = latin.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
    if (slug.length <= MAX_LENGTH) return slug;
    const cut = slug.slice(0, MAX_LENGTH);
    return (cut.includes("-") ? cut.slice(0, cut.lastIndexOf("-")) : cut).replace(/-+$/, "");
}

export function shopPageUrl(slug: string) {
    return new URL(`/shop/${slug}`, process.env.APP_URL || "https://marteo.ge").toString();
}

const isUniqueViolation = (cause: unknown) => typeof cause === "object" && cause !== null && (cause as { code?: unknown }).code === "P2002";

/**
 * ბიზნესის მისამართი marteoShop-ში. პირველად იქმნება სახელიდან და შემდეგ აღარ იცვლება,
 * სახელის შეცვლის შემდეგაც, რომ უკვე გაზიარებული ბმული არ გაფუჭდეს. დაკავებულზე ემატება -2, -3…
 */
export async function ensureShopSlug(prisma: Prisma, businessId: string): Promise<string | null> {
    const business = await prisma.business.findUnique({ where: { id: businessId }, select: { name: true, shopSlug: true } });
    if (!business) return null;
    if (business.shopSlug) return business.shopSlug;

    let base = slugFromName(business.name);
    if (base.length < 2) base = "shop";
    if (RESERVED.has(base)) base = `${base}-shop`;
    for (let attempt = 1; attempt <= 50; attempt++) {
        const candidate = attempt === 1 ? base : `${base}-${attempt}`;
        if (await prisma.business.findUnique({ where: { shopSlug: candidate }, select: { id: true } })) continue;
        try {
            // მხოლოდ თუ ჯერ არ აქვს: ორი ერთდროული მოთხოვნა ერთმანეთს არ გადააწერს.
            await prisma.business.updateMany({ where: { id: businessId, shopSlug: null }, data: { shopSlug: candidate } });
        } catch (cause: unknown) {
            if (isUniqueViolation(cause)) continue;
            throw cause;
        }
        const saved = await prisma.business.findUnique({ where: { id: businessId }, select: { shopSlug: true } });
        return saved?.shopSlug ?? null;
    }
    return null;
}
