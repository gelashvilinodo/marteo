import "server-only";
import type { createPrismaClient } from "@/lib/prisma";
import { getShopStockItems, type ShopStockItem } from "@/lib/marteoshop/stock-picker";

type Prisma = ReturnType<typeof createPrismaClient>;

/** შენახული პროდუქტი რედაქტირების ფანჯრისთვის; ბრაუზერი ამას ShopDraft-ად აქცევს (draftFromSaved). */
export type SavedShopProduct = {
    id: string;
    kind: "products" | "materials";
    name: string; category: string; brand: string | null; description: string;
    colors: Array<{ name: string; hex: string; photos: string[]; sizes: Array<{ size: string | null; price: string; discountPrice: string | null; stock: ShopStockItem }> }>;
};

export async function getShopProductForEdit(prisma: Prisma, businessId: string, id: string): Promise<SavedShopProduct | null> {
    const product = await prisma.shopProduct.findFirst({
        where: { id, businessId },
        select: {
            id: true, name: true, category: true, brand: true, description: true,
            colors: {
                orderBy: { position: "asc" },
                select: {
                    name: true, hex: true,
                    photos: { orderBy: { position: "asc" }, select: { url: true } },
                    variants: { orderBy: { position: "asc" }, select: { size: true, price: true, discountPrice: true, inventoryItemId: true, materialId: true } },
                },
            },
        },
    });
    if (!product) return null;
    const variants = product.colors.flatMap(color => color.variants);
    const kind = variants.some(variant => variant.materialId) ? "materials" : "products";
    const ids = variants.map(variant => (variant.materialId ?? variant.inventoryItemId) as string);
    const stock = await getShopStockItems(prisma, businessId, kind, ids, product.id);
    return {
        id: product.id, kind, name: product.name, category: product.category, brand: product.brand, description: product.description,
        colors: product.colors.map(color => ({
            name: color.name,
            hex: color.hex,
            photos: color.photos.map(photo => photo.url),
            // მარაგიდან წაშლილი ვარიანტი CASCADE-ით ისედაც ქრება, ამიტომ stock ყოველთვის არის.
            sizes: color.variants.flatMap(variant => {
                const item = stock.get((variant.materialId ?? variant.inventoryItemId) as string);
                return item ? [{ size: variant.size, price: variant.price.toFixed(2), discountPrice: variant.discountPrice?.toFixed(2) ?? null, stock: item }] : [];
            }),
        })).filter(color => color.sizes.length > 0),
    };
}
