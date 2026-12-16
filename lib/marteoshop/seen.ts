// ნანახი კატეგორიების ქუქი (ShopViewTracker წერს, interests.ts კითხულობს): "bags/handbags:3,clothes/dresses:1".
export const SHOP_SEEN_COOKIE = "shop_seen";
export const SHOP_SEEN_MAX = 15;
export const SHOP_SEEN_MAX_COUNT = 20;

/** ქუქის მნიშვნელობა → კატეგორია → რამდენჯერ ნახა. დაზიანებული ნაწილი უბრალოდ იშლება. */
export function parseShopSeen(raw: string | undefined): Map<string, number> {
    const seen = new Map<string, number>();
    if (!raw) return seen;
    let text = raw;
    try { text = decodeURIComponent(raw); } catch { return seen; }
    for (const part of text.split(",").slice(0, SHOP_SEEN_MAX)) {
        const [key, n] = part.split(":");
        const count = Number(n);
        if (key && /^[a-z0-9-]+(\/[a-z0-9-]+)?$/.test(key) && Number.isInteger(count) && count > 0) {
            seen.set(key, Math.min(count, SHOP_SEEN_MAX_COUNT));
        }
    }
    return seen;
}
