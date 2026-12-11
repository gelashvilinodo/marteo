import type { ShopStockItem } from "@/lib/marteoshop/stock-picker";
import type { SavedShopProduct } from "@/lib/marteoshop/edit";
import { isShopCategory } from "@/lib/marteoshop/categories";

// მაღაზიის პროდუქტის მონახაზი ფანჯარაში: ფერები ბლოკებადაა, ყოველ ფერს თავისი ზომები აქვს,
// ყოველი ზომა კი მარაგის ერთ ვარიანტზე (ან მასალაზე) არის მიბმული.

export type DraftSize = {
    key: string;
    stock: ShopStockItem;
    size: string;
    noSize: boolean;
    price: string;
    // ფასდაკლება: ცარიელი = არ არის. ორივე ველი ერთმანეთს ავსებს; discountFrom — რომელი ჩაწერა ბოლოს,
    // ძველი ფასის შეცვლისას ის რჩება უცვლელი და მეორე ხელახლა ითვლება.
    discountPrice: string;
    discountPercent: string;
    discountFrom: "price" | "percent";
};
// ატვირთული ფოტო; სიაში პირველი — მთავარი.
export type DraftPhoto = { key: string; url: string };
export type DraftColor = { key: string; name: string; hex: string; photos: DraftPhoto[]; sizes: DraftSize[] };
export type ShopDraft = {
    // რედაქტირებისას შენახული პროდუქტის id; ახალზე null.
    productId: string | null;
    // მარაგის სახელი: „სხვა ფერი / სხვა ზომა“ ამით ეძებს მსგავს ვარიანტებს.
    stockName: string;
    stockCategory: string;
    kind: "products" | "materials";
    name: string;
    category: string;
    brand: string;
    noBrand: boolean;
    description: string;
    colors: DraftColor[];
};

export const PHOTOS_MIN = 3;
export const PHOTOS_MAX = 10;

let counter = 0;
const nextKey = () => `k${Date.now().toString(36)}${(counter++).toString(36)}`;

const COLOR_HEX: Record<string, string> = {
    "შავი": "#111111", "თეთრი": "#ffffff", "ნაცრისფერი": "#9ca3af", "რუხი": "#9ca3af", "წითელი": "#dc2626",
    "ლურჯი": "#2563eb", "მუქი ლურჯი": "#1e3a8a", "ცისფერი": "#7dd3fc", "მწვანე": "#16a34a", "ყვითელი": "#facc15",
    "ნარინჯისფერი": "#f97316", "ვარდისფერი": "#f472b6", "იასამნისფერი": "#a78bfa", "იისფერი": "#7c3aed",
    "ყავისფერი": "#7c4a1e", "ბეჟი": "#e8d5b5", "ბეჟისფერი": "#e8d5b5", "კრემისფერი": "#f5ecd7", "ოქროსფერი": "#d4a017",
    "ვერცხლისფერი": "#c0c0c0", "ბორდო": "#7f1d1d", "ხაკი": "#6b6b3a",
    black: "#111111", white: "#ffffff", grey: "#9ca3af", gray: "#9ca3af", red: "#dc2626", blue: "#2563eb",
    navy: "#1e3a8a", green: "#16a34a", yellow: "#facc15", orange: "#f97316", pink: "#f472b6", purple: "#7c3aed",
    brown: "#7c4a1e", beige: "#e8d5b5", cream: "#f5ecd7", gold: "#d4a017", silver: "#c0c0c0", khaki: "#6b6b3a",
};

/** ფერის სახელიდან კოდის მიხვედრა; უცნობი სახელისთვის ცარიელი — ბიზნესი თვითონ აირჩევს. */
export function guessColorHex(name: string) {
    return COLOR_HEX[name.trim().toLowerCase()] ?? "";
}

export const isHexColor = (value: string) => /^#[0-9a-f]{6}$/.test(value);

// მარაგის ვარიანტის/მასალის id: UUID ან cuid.
export const isStockId = (value: unknown): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{10,40}$/.test(value);

function sizeFromStock(stock: ShopStockItem): DraftSize {
    return { key: nextKey(), stock, size: stock.size, noSize: stock.size.trim() === "", price: stock.salePrice ?? "", discountPrice: "", discountPercent: "", discountFrom: "price" };
}

export function colorFromStock(stock: ShopStockItem): DraftColor {
    return { key: nextKey(), name: stock.color, hex: guessColorHex(stock.color), photos: [], sizes: [sizeFromStock(stock)] };
}

export function draftFromStock(stock: ShopStockItem): ShopDraft {
    return {
        productId: null,
        stockName: stock.name,
        stockCategory: stock.category,
        kind: stock.source === "MATERIAL" ? "materials" : "products",
        name: stock.name,
        category: "",
        brand: stock.brand,
        noBrand: false,
        description: stock.description,
        colors: [colorFromStock(stock)],
    };
}

/** შენახული პროდუქტი რედაქტირების ფანჯრისთვის. */
export function draftFromSaved(saved: SavedShopProduct): ShopDraft {
    const first = saved.colors[0]?.sizes[0]?.stock;
    return {
        productId: saved.id,
        stockName: first?.name ?? saved.name,
        stockCategory: first?.category ?? "",
        kind: saved.kind,
        name: saved.name,
        category: saved.category,
        brand: saved.brand ?? "",
        noBrand: saved.brand === null,
        description: saved.description,
        colors: saved.colors.map(color => ({
            key: nextKey(),
            name: color.name,
            hex: color.hex,
            photos: color.photos.map(url => ({ key: nextKey(), url })),
            sizes: color.sizes.map(size => ({ key: nextKey(), stock: size.stock, size: size.size ?? "", noSize: size.size === null, price: size.price,
                discountPrice: size.discountPrice ?? "", discountPercent: size.discountPrice ? percentOff(size.price, size.discountPrice) : "", discountFrom: "price" as const })),
        })),
    };
}

/** „სხვა ფერი“: იგივე ფერის სახელი უკვე თუ არის, ვარიანტი იმ ფერს ემატება როგორც ზომა. */
export function addColorFromStock(draft: ShopDraft, stock: ShopStockItem): ShopDraft {
    const same = stock.color.trim() !== "" && draft.colors.find(color => color.name.trim().toLowerCase() === stock.color.trim().toLowerCase());
    if (same) return addSizeFromStock(draft, same.key, stock);
    return { ...draft, colors: [...draft.colors, colorFromStock(stock)] };
}

export function addSizeFromStock(draft: ShopDraft, colorKey: string, stock: ShopStockItem): ShopDraft {
    return { ...draft, colors: draft.colors.map(color => color.key === colorKey ? { ...color, sizes: [...color.sizes, sizeFromStock(stock)] } : color) };
}

export const chosenStockIds = (draft: ShopDraft) => draft.colors.flatMap(color => color.sizes.map(size => size.stock.id));

/** გამოქვეყნებისთვის: მხოლოდ ის, რაც სერვერს სჭირდება (lib/marteoshop/publish.ts ხელახლა ამოწმებს). */
export function publishPayload(draft: ShopDraft) {
    return {
        kind: draft.kind,
        name: draft.name.trim(),
        category: draft.category,
        brand: draft.noBrand ? null : draft.brand.trim(),
        description: draft.description.trim(),
        colors: draft.colors.map(color => ({
            name: color.name.trim(),
            hex: color.hex,
            photos: color.photos.map(photo => photo.url),
            sizes: color.sizes.map(size => ({ stockId: size.stock.id, size: size.noSize ? null : size.size.trim(), price: size.price.trim().replace(",", "."),
                discountPrice: size.discountPrice.trim() ? size.discountPrice.trim().replace(",", ".") : null })),
        })),
    };
}

export const outOfStockSizes = (draft: ShopDraft) => draft.colors.flatMap(color => color.sizes.filter(size => Number(size.stock.goodStock) <= 0));

const amount = (value: string) => /^\d+([.,]\d{1,2})?$/.test(value.trim()) ? Number(value.trim().replace(",", ".")) : NaN;
const percentAmount = (value: string) => /^\d{1,2}([.,]\d{1,2})?$/.test(value.trim()) ? Number(value.trim().replace(",", ".")) : NaN;
// 45.50 → „45.5“, 36.00 → „36“: ველში ზედმეტი ნულები არ ჩანს.
const short = (value: number) => String(Number(value.toFixed(2)));

/** რამდენპროცენტიანია ფასდაკლება: ძველი ფასიდან და ახალი ფასიდან, მეათედამდე დამრგვალებული. */
export function percentOff(price: string, discountPrice: string) {
    const full = amount(price);
    const sale = amount(discountPrice);
    if (!(full > 0) || !(sale > 0) || sale >= full) return "";
    return String(Math.round((1 - sale / full) * 1000) / 10);
}

/** ფასდაკლებული ფასი პროცენტიდან, თეთრამდე დამრგვალებული. */
export function priceAfterPercent(price: string, percent: string) {
    const full = amount(price);
    const off = percentAmount(percent);
    if (!(full > 0) || !(off > 0) || off >= 100) return "";
    const sale = Math.round(full * (100 - off)) / 100;
    return sale > 0 && sale < full ? short(sale) : "";
}

/**
 * ფასის, ფასდაკლებული ფასის ან პროცენტის ცვლილება: მეორე ველი თავისით ივსება.
 * ფასდაკლებული ფასი ან პროცენტი წაშალა → ორივე ცარიელდება (ფასდაკლება აღარ არის).
 */
export function changeSizePrice(size: DraftSize, field: "price" | "discountPrice" | "discountPercent", value: string): DraftSize {
    if (field === "price") {
        if (!size.discountPrice.trim() && !size.discountPercent.trim()) return { ...size, price: value };
        return size.discountFrom === "percent"
            ? { ...size, price: value, discountPrice: priceAfterPercent(value, size.discountPercent) }
            : { ...size, price: value, discountPercent: percentOff(value, size.discountPrice) };
    }
    if (!value.trim()) return { ...size, discountPrice: "", discountPercent: "", discountFrom: "price" };
    return field === "discountPrice"
        ? { ...size, discountPrice: value, discountPercent: percentOff(size.price, value), discountFrom: "price" }
        : { ...size, discountPercent: value, discountPrice: priceAfterPercent(size.price, value), discountFrom: "percent" };
}

function validPrice(value: string) {
    if (!/^\d+([.,]\d{1,2})?$/.test(value.trim())) return false;
    return Number(value.replace(",", ".")) > 0;
}

/** გამოქვეყნებამდე: ყველა ველი სავალდებულოა. აბრუნებს შეცდომებს ველის მიხედვით. */
export function validateDraft(draft: ShopDraft) {
    const errors: Record<string, string> = {};
    if (!draft.name.trim()) errors.name = "მიუთითეთ სახელი.";
    else if (draft.name.trim().length > 200) errors.name = "სახელი 200 სიმბოლოზე მეტი არ უნდა იყოს.";
    if (!isShopCategory(draft.category)) errors.category = "აირჩიეთ კატეგორია.";
    if (!draft.noBrand && !draft.brand.trim()) errors.brand = "მიუთითეთ ბრენდი ან მონიშნეთ „ბრენდი არ აქვს“.";
    if (!draft.description.trim()) errors.description = "დაწერეთ აღწერა.";
    else if (draft.description.trim().length > 5000) errors.description = "აღწერა 5000 სიმბოლოზე მეტი არ უნდა იყოს.";
    for (const color of draft.colors) {
        if (!color.name.trim()) errors[`${color.key}.name`] = "მიუთითეთ ფერის სახელი.";
        if (!isHexColor(color.hex)) errors[`${color.key}.hex`] = "აირჩიეთ ფერი.";
        if (color.photos.length < PHOTOS_MIN) errors[`${color.key}.photos`] = `დაამატეთ მინიმუმ ${PHOTOS_MIN} ფოტო (მთავარი + ${PHOTOS_MIN - 1} დამატებითი).`;
        else if (color.photos.length > PHOTOS_MAX) errors[`${color.key}.photos`] = `ერთ ფერზე მაქსიმუმ ${PHOTOS_MAX} ფოტოა.`;
        const seen = new Set<string>();
        for (const size of color.sizes) {
            const label = size.noSize ? "" : size.size.trim().toLowerCase();
            if (!size.noSize && !label) errors[`${size.key}.size`] = "მიუთითეთ ზომა ან მონიშნეთ „ზომა არ აქვს“.";
            else if (seen.has(label)) errors[`${size.key}.size`] = "ეს ზომა ამ ფერში უკვე არის.";
            seen.add(label);
            if (!validPrice(size.price)) errors[`${size.key}.price`] = "მიუთითეთ ფასი, მაგ. 45 ან 45.50.";
            else if (size.discountFrom === "percent" && size.discountPercent.trim() && !priceAfterPercent(size.price, size.discountPercent)) {
                errors[`${size.key}.discount`] = "პროცენტი უნდა იყოს 0-დან 100-მდე, მაგ. 20 ან 12.5.";
            } else if (size.discountPrice.trim()) {
                if (!validPrice(size.discountPrice)) errors[`${size.key}.discount`] = "ფასდაკლებული ფასი მიუთითეთ ასე: 36 ან 36.50.";
                else if (amount(size.discountPrice) >= amount(size.price)) errors[`${size.key}.discount`] = "ფასდაკლებული ფასი ძველ ფასზე ნაკლები უნდა იყოს.";
            }
        }
    }
    const names = draft.colors.map(color => color.name.trim().toLowerCase()).filter(Boolean);
    if (new Set(names).size !== names.length) errors.colors = "ორ ფერს ერთნაირი სახელი აქვს.";
    return errors;
}
