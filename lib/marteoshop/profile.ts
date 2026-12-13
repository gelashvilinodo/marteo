// marteoShop-ის მაღაზიის პროფილი: ის, რასაც მყიდველი მაღაზიის გვერდზე ხედავს. ყველა ველი არასავალდებულოა.
// ბიზნესის საერთო ტელეფონი / ელფოსტა / მისამართი (ინვოისისთვის) ცალკეა და აქ არ იცვლება.

export const SHOP_PROFILE_FIELDS = [
    "shopAbout", "shopPhone", "shopEmail", "shopCity", "shopAddress",
    "shopInstagram", "shopFacebook", "shopTiktok", "shopWebsite", "shopPolicy",
] as const;
export type ShopProfileField = typeof SHOP_PROFILE_FIELDS[number];
export type ShopProfile = Record<ShopProfileField, string>;

export const SHOP_PROFILE_LIMITS: Record<ShopProfileField, number> = {
    shopAbout: 1000, shopPhone: 30, shopEmail: 120, shopCity: 60, shopAddress: 200,
    shopInstagram: 200, shopFacebook: 200, shopTiktok: 200, shopWebsite: 200, shopPolicy: 5000,
};

const SOCIAL: Partial<Record<ShopProfileField, { label: string; hosts: string[] }>> = {
    shopInstagram: { label: "Instagram", hosts: ["instagram.com"] },
    shopFacebook: { label: "Facebook", hosts: ["facebook.com", "fb.com"] },
    shopTiktok: { label: "TikTok", hosts: ["tiktok.com"] },
};

export function emptyShopProfile(): ShopProfile {
    return Object.fromEntries(SHOP_PROFILE_FIELDS.map(field => [field, ""])) as ShopProfile;
}

function hostOf(value: string) {
    try {
        const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
        return url.protocol === "https:" || url.protocol === "http:" ? url.hostname.toLowerCase().replace(/^www\.|^m\./, "") : null;
    } catch {
        return null;
    }
}

/** ფორმისთვისაც და სერვერისთვისაც: შეცდომები ველების მიხედვით (ცარიელი ველი ყოველთვის მისაღებია). */
export function validateShopProfile(profile: ShopProfile): Partial<Record<ShopProfileField, string>> {
    const errors: Partial<Record<ShopProfileField, string>> = {};
    for (const field of SHOP_PROFILE_FIELDS) {
        const value = profile[field].trim();
        if (!value) continue;
        if (value.length > SHOP_PROFILE_LIMITS[field]) { errors[field] = `მაქსიმუმ ${SHOP_PROFILE_LIMITS[field]} სიმბოლო.`; continue; }
        const social = SOCIAL[field];
        if (social) {
            // @სახელი, სახელი ან ბმული ამავე საიტზე.
            const handle = /^@?[\p{L}\p{N}._-]{1,100}$/u.test(value);
            const host = handle ? null : hostOf(value);
            if (!handle && !(host && social.hosts.some(item => host === item || host.endsWith(`.${item}`)))) errors[field] = `ჩაწერეთ ${social.label}-ის სახელი ან ბმული.`;
        }
    }
    const phone = profile.shopPhone.trim();
    if (phone && !/^\+?[\d\s()-]{6,30}$/.test(phone)) errors.shopPhone = "ტელეფონი არასწორია.";
    const email = profile.shopEmail.trim();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.shopEmail = "ელფოსტა არასწორია.";
    const website = profile.shopWebsite.trim();
    if (website && !hostOf(website)?.includes(".")) errors.shopWebsite = "ბმული არასწორია.";
    return errors;
}

/** შესანახად: ზედმეტი ჰარები იჭრება, ცარიელი ველი null ხდება. */
export function shopProfileToData(profile: ShopProfile): Record<ShopProfileField, string | null> {
    return Object.fromEntries(SHOP_PROFILE_FIELDS.map(field => [field, profile[field].trim() || null])) as Record<ShopProfileField, string | null>;
}

/** სერვერზე: მოსული JSON → პროფილი (უცნობი ველები იგნორირდება, არატექსტური → შეცდომა). */
export function parseShopProfile(body: unknown): ShopProfile | null {
    if (!body || typeof body !== "object") return null;
    const profile = emptyShopProfile();
    for (const field of SHOP_PROFILE_FIELDS) {
        const value = (body as Record<string, unknown>)[field];
        if (value === undefined || value === null) continue;
        if (typeof value !== "string") return null;
        profile[field] = value;
    }
    return profile;
}
