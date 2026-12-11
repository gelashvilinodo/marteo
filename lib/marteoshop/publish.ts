import "server-only";
import { isShopCategory } from "@/lib/marteoshop/categories";
import { PHOTOS_MAX, PHOTOS_MIN, isHexColor, isStockId } from "@/lib/marteoshop/draft";
import type { createPrismaClient } from "@/lib/prisma";

type Prisma = ReturnType<typeof createPrismaClient>;

export class ShopPublishError extends Error {
    constructor(message: string, public status = 422) { super(message); this.name = "ShopPublishError"; }
}

/** ბრაუზერიდან მოსული პროდუქტი (ShopProductEditor აგზავნის). */
export type ShopPublishPayload = {
    kind: "products" | "materials";
    name: string;
    category: string;
    brand: string | null;
    description: string;
    colors: Array<{ name: string; hex: string; photos: string[]; sizes: Array<{ stockId: string; size: string | null; price: string; discountPrice: string | null }> }>;
};

type ParsedSize = { stockId: string; size: string | null; price: string; discountPrice: string | null };
type ParsedColor = { name: string; hex: string; photos: string[]; sizes: ParsedSize[] };
type Parsed = { kind: "products" | "materials"; name: string; category: string; brand: string | null; description: string; colors: ParsedColor[] };

const MAX_COLORS = 30;
const MAX_SIZES = 40;
const MAX_PRICE = 1_000_000;
const STORAGE_PREFIX = "https://uwxmbyweyvnekzzecroz.supabase.co/storage/v1/object/public/product-images/";

const fail = (message: string): never => { throw new ShopPublishError(message); };
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === "object" && value !== null && !Array.isArray(value);

function text(value: unknown, label: string, max: number, required = true) {
    if (value === null && !required) return null;
    if (typeof value !== "string") return fail(`${label}: არასწორი მნიშვნელობა.`);
    const trimmed = value.trim();
    if (!trimmed) return required ? fail(`${label}: ველი სავალდებულოა.`) : null;
    if (trimmed.length > max) return fail(`${label}: მაქსიმუმ ${max} სიმბოლო.`);
    return trimmed;
}

function price(value: unknown) {
    const raw = typeof value === "string" ? value.trim().replace(",", ".") : "";
    if (!/^\d{1,7}(\.\d{1,2})?$/.test(raw)) return fail("ფასი არასწორია. მიუთითეთ მაგ. 45 ან 45.50.");
    const amount = Number(raw);
    if (amount <= 0 || amount > MAX_PRICE) return fail("ფასი უნდა იყოს 0-ზე მეტი.");
    return amount.toFixed(2);
}

// ფოტო მხოლოდ ამ ბიზნესის საცავიდან, /api/marteoshop/photos-ით ატვირთული (მაღაზიის ქავერიც).
export function photo(value: unknown, businessId: string) {
    if (typeof value !== "string" || !value.startsWith(`${STORAGE_PREFIX}${businessId}/`)) return fail("ფოტო არასწორია. ატვირთეთ ხელახლა.");
    const file = value.slice(STORAGE_PREFIX.length + businessId.length + 1);
    if (!/^[0-9a-f-]{36}(\.full)?\.(webp|jpg|png)$/.test(file)) return fail("ფოტო არასწორია. ატვირთეთ ხელახლა.");
    return value;
}

/** სერვერის შემოწმება: იგივე წესები, რაც ფანჯარაში (lib/marteoshop/draft.ts), ბრაუზერს არ ვენდობით. */
export function parsePublishPayload(body: unknown, businessId: string): Parsed {
    if (!isObject(body)) return fail("მონაცემები არასწორია.");
    const kind = body.kind === "materials" ? "materials" : body.kind === "products" ? "products" : fail("მარაგის ტიპი არასწორია.");
    const name = text(body.name, "სახელი", 200) as string;
    if (!isShopCategory(body.category)) fail("აირჩიეთ კატეგორია.");
    const brand = text(body.brand, "ბრენდი", 120, false);
    const description = text(body.description, "აღწერა", 5000) as string;
    if (!Array.isArray(body.colors) || body.colors.length === 0) fail("დაამატეთ მინიმუმ ერთი ფერი.");
    if ((body.colors as unknown[]).length > MAX_COLORS) fail(`მაქსიმუმ ${MAX_COLORS} ფერი.`);

    const colorNames = new Set<string>();
    const stockIds = new Set<string>();
    const photos = new Set<string>();
    const colors = (body.colors as unknown[]).map((raw): ParsedColor => {
        if (!isObject(raw)) return fail("ფერის მონაცემები არასწორია.");
        const colorName = text(raw.name, "ფერის სახელი", 60) as string;
        if (colorNames.has(colorName.toLowerCase())) fail("ორ ფერს ერთნაირი სახელი აქვს.");
        colorNames.add(colorName.toLowerCase());
        if (typeof raw.hex !== "string" || !isHexColor(raw.hex)) fail(`„${colorName}“: აირჩიეთ ფერი.`);
        if (!Array.isArray(raw.photos) || raw.photos.length < PHOTOS_MIN || raw.photos.length > PHOTOS_MAX) {
            fail(`„${colorName}“: საჭიროა ${PHOTOS_MIN}–${PHOTOS_MAX} ფოტო.`);
        }
        const colorPhotos = (raw.photos as unknown[]).map(url => {
            const value = photo(url, businessId);
            if (photos.has(value)) fail("ერთი ფოტო ორჯერაა დამატებული.");
            photos.add(value);
            return value;
        });
        if (!Array.isArray(raw.sizes) || raw.sizes.length === 0 || raw.sizes.length > MAX_SIZES) fail(`„${colorName}“: ზომების რაოდენობა არასწორია.`);
        const sizeNames = new Set<string>();
        const sizes = (raw.sizes as unknown[]).map((rawSize): ParsedSize => {
            if (!isObject(rawSize)) return fail("ზომის მონაცემები არასწორია.");
            if (!isStockId(rawSize.stockId)) return fail("მარაგის ვარიანტი არასწორია.");
            if (stockIds.has(rawSize.stockId)) fail("ერთი მარაგის ვარიანტი ორჯერაა არჩეული.");
            stockIds.add(rawSize.stockId);
            const size = text(rawSize.size, "ზომა", 40, false);
            const key = size?.toLowerCase() ?? "";
            if (sizeNames.has(key)) fail(`„${colorName}“: ერთი ზომა ორჯერაა.`);
            sizeNames.add(key);
            const full = price(rawSize.price);
            // ფასდაკლება არასავალდებულოა; თუ არის, ძველ ფასზე ნაკლები უნდა იყოს.
            let discountPrice: string | null = null;
            if (rawSize.discountPrice !== null && rawSize.discountPrice !== undefined && rawSize.discountPrice !== "") {
                discountPrice = price(rawSize.discountPrice);
                if (Number(discountPrice) >= Number(full)) fail("ფასდაკლებული ფასი ძველ ფასზე ნაკლები უნდა იყოს.");
            }
            return { stockId: rawSize.stockId, size, price: full, discountPrice };
        });
        return { name: colorName, hex: raw.hex as string, photos: colorPhotos, sizes };
    });
    return { kind, name, category: body.category as string, brand, description, colors };
}

const isUniqueViolation = (cause: unknown) => typeof cause === "object" && cause !== null && (cause as { code?: unknown }).code === "P2002";

type Tx = Parameters<Parameters<Prisma["$transaction"]>[0]>[0];

// ყველა ვარიანტი ამ ბიზნესისაა, აქტიურია და სხვა მაღაზიის პროდუქტში არ არის (ამ პროდუქტის გარდა).
async function checkStock(tx: Tx, businessId: string, input: Parsed, ownProductId: string | null) {
    const ids = input.colors.flatMap(color => color.sizes.map(size => size.stockId));
    const materials = input.kind === "materials";
    const owned = materials
        ? await tx.material.findMany({ where: { id: { in: ids }, businessId }, select: { id: true } })
        : await tx.inventoryItem.findMany({ where: { id: { in: ids }, businessId, isActive: true }, select: { id: true } });
    if (owned.length !== ids.length) throw new ShopPublishError("ზოგი ვარიანტი მარაგში აღარ არის. წაშალეთ ის ან აირჩიეთ ხელახლა.", 409);
    const taken = await tx.shopProductVariant.count({
        where: {
            ...(materials ? { materialId: { in: ids } } : { inventoryItemId: { in: ids } }),
            ...(ownProductId ? { NOT: { shopProductId: ownProductId } } : {}),
        },
    });
    if (taken) throw new ShopPublishError("ზოგი ვარიანტი უკვე გამოქვეყნებულია სხვა პროდუქტში.", 409);
}

async function writeColors(tx: Tx, productId: string, input: Parsed) {
    const materials = input.kind === "materials";
    for (const [colorIndex, color] of input.colors.entries()) {
        const created = await tx.shopProductColor.create({
            data: { shopProductId: productId, name: color.name, hex: color.hex, position: colorIndex },
            select: { id: true },
        });
        await tx.shopProductPhoto.createMany({ data: color.photos.map((url, position) => ({ colorId: created.id, url, position })) });
        await tx.shopProductVariant.createMany({
            data: color.sizes.map((size, position) => ({
                shopProductId: productId, colorId: created.id, position, size: size.size, price: size.price, discountPrice: size.discountPrice,
                ...(materials ? { materialId: size.stockId } : { inventoryItemId: size.stockId }),
            })),
        });
    }
}

async function inTransaction<T>(prisma: Prisma, work: (tx: Tx) => Promise<T>) {
    try {
        return await prisma.$transaction(work, { timeout: 20000 });
    } catch (cause: unknown) {
        if (isUniqueViolation(cause)) throw new ShopPublishError("ზოგი ვარიანტი უკვე გამოქვეყნებულია სხვა პროდუქტში.", 409);
        throw cause;
    }
}

/** ახალი პროდუქტი: ერთ ტრანზაქციაში შემოწმება და პროდუქტის, ფერების, ფოტოების, ვარიანტების შენახვა. მარაგს არ ვეხებით. */
export function publishShopProduct(prisma: Prisma, businessId: string, input: Parsed) {
    return inTransaction(prisma, async tx => {
        await checkStock(tx, businessId, input, null);
        const product = await tx.shopProduct.create({
            data: { businessId, name: input.name, category: input.category, brand: input.brand, description: input.description },
            select: { id: true },
        });
        await writeColors(tx, product.id, input);
        return product;
    });
}

/**
 * რედაქტირება: ფერები, ფოტოები და ვარიანტები თავიდან იწერება (ძველი იშლება CASCADE-ით),
 * დამალვის მდგომარეობა და გამოქვეყნების თარიღი რჩება.
 */
export function updateShopProduct(prisma: Prisma, businessId: string, id: string, input: Parsed) {
    return inTransaction(prisma, async tx => {
        const updated = await tx.shopProduct.updateMany({
            where: { id, businessId },
            data: { name: input.name, category: input.category, brand: input.brand, description: input.description },
        });
        if (!updated.count) throw new ShopPublishError("პროდუქტი ვერ მოიძებნა.", 404);
        await checkStock(tx, businessId, input, id);
        await tx.shopProductColor.deleteMany({ where: { shopProductId: id } });
        await writeColors(tx, id, input);
        return { id };
    });
}
