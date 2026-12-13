import "server-only";
import { sql } from "@prisma/client-runtime-utils";
import type { createPgReader } from "@/lib/database/pg-reader";

type Reader = ReturnType<typeof createPgReader>;

/**
 * მაღაზიის საჯარო ინფორმაცია მაღაზიის გვერდისთვის (/shop/<slug>): მხოლოდ ის, რაც მყიდველმა უნდა ნახოს.
 * მაღაზიის პროფილი (lib/marteoshop/profile.ts) მთლიანად საჯაროა. გაყიდვის მონაცემებიდან (lib/marteoshop/sales.ts)
 * ჩანს მხოლოდ გამყიდველის იურიდიული სახელი და ფორმა; შპს-ს საიდენტიფიკაციო კოდი და იურიდიული მისამართი
 * რეესტრშიც საჯაროა, ამიტომ ჩანს. ი/მ-ს კოდი პირადი ნომერია და მისამართი ხშირად სახლისაა — არ ჩანს.
 * IBAN, ანგარიშის მფლობელი და დღგ არასდროს ჩანს.
 */
export type ShopPublicInfo = {
    about: string | null;
    phone: string | null;
    email: string | null;
    city: string | null;
    address: string | null;
    policy: string | null;
    website: { href: string; label: string } | null;
    socials: Array<{ key: "instagram" | "facebook" | "tiktok"; label: string; href: string }>;
    seller: { name: string; form: string | null; code: string | null; address: string | null } | null;
};

type Row = {
    shopAbout: string | null; shopPhone: string | null; shopEmail: string | null; shopCity: string | null;
    shopAddress: string | null; shopInstagram: string | null; shopFacebook: string | null; shopTiktok: string | null;
    shopWebsite: string | null; shopPolicy: string | null;
    shopLegalType: string | null; shopLegalName: string | null; shopLegalCode: string | null; shopLegalAddress: string | null;
};

const LEGAL_FORMS: Record<string, string> = { IE: "ი/მ", LLC: "შპს" };

/** https:// ბმული; თუ მისამართი სხვა პროტოკოლითაა ან არასწორია — null. */
function toUrl(value: string) {
    try {
        const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
        return url.protocol === "https:" || url.protocol === "http:" ? url : null;
    } catch {
        return null;
    }
}

/** სოციალური ქსელი: „@სახელი“ / „სახელი“ → პროფილის ბმული; სრული ბმული რჩება როგორც არის (ფორმაში ჰოსტი უკვე შემოწმებულია). */
function socialHref(value: string, base: string, at: boolean) {
    const handle = value.match(/^@?([\p{L}\p{N}._-]{1,100})$/u)?.[1];
    if (handle) return `${base}/${at ? "@" : ""}${encodeURIComponent(handle)}`;
    return toUrl(value)?.href ?? null;
}

export async function getShopPublicInfo(reader: Reader, businessId: string): Promise<ShopPublicInfo> {
    const [row] = await reader.$queryRaw<Row[]>(sql`
        SELECT "shopAbout", "shopPhone", "shopEmail", "shopCity", "shopAddress", "shopInstagram", "shopFacebook", "shopTiktok",
               "shopWebsite", "shopPolicy", "shopLegalType", "shopLegalName", "shopLegalCode", "shopLegalAddress"
        FROM "Business" WHERE id = ${businessId}
    `);
    const text = (value: string | null | undefined) => value?.trim() || null;

    const socials: ShopPublicInfo["socials"] = [];
    const addSocial = (key: ShopPublicInfo["socials"][number]["key"], label: string, value: string | null | undefined, base: string, at = false) => {
        const href = text(value) && socialHref(text(value)!, base, at);
        if (href) socials.push({ key, label, href });
    };
    addSocial("instagram", "Instagram", row?.shopInstagram, "https://www.instagram.com");
    addSocial("facebook", "Facebook", row?.shopFacebook, "https://www.facebook.com");
    addSocial("tiktok", "TikTok", row?.shopTiktok, "https://www.tiktok.com", true);

    const websiteUrl = text(row?.shopWebsite) && toUrl(text(row?.shopWebsite)!);
    const legalName = text(row?.shopLegalName);
    // ი/მ-ს პირადი ნომერი და მისამართი არ ჩანს; შპს-სა და „სხვას“ — ჩანს.
    const personal = row?.shopLegalType === "IE";

    return {
        about: text(row?.shopAbout),
        phone: text(row?.shopPhone),
        email: text(row?.shopEmail),
        city: text(row?.shopCity),
        address: text(row?.shopAddress),
        policy: text(row?.shopPolicy),
        website: websiteUrl ? { href: websiteUrl.href, label: websiteUrl.hostname.replace(/^www\./, "") } : null,
        socials,
        seller: legalName ? {
            name: legalName,
            form: row?.shopLegalType ? LEGAL_FORMS[row.shopLegalType] ?? null : null,
            code: personal ? null : text(row?.shopLegalCode),
            address: personal ? null : text(row?.shopLegalAddress),
        } : null,
    };
}

/** აქვს თუ არა მაღაზიას საერთოდ რამე საჩვენებელი ინფორმაციის ბლოკში. */
export function hasShopInfo(info: ShopPublicInfo) {
    return Boolean(info.about || info.phone || info.email || info.city || info.address || info.policy || info.website || info.socials.length || info.seller);
}
