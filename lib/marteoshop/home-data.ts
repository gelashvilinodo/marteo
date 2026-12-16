import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import { sql, type Sql } from "@prisma/client-runtime-utils";
import { createPgReader } from "@/lib/database/pg-reader";
import { getAdminUser } from "@/lib/admin/authorization";
import { getShopInterests } from "@/lib/marteoshop/interests";
import {
    getShopDirectory, getShopHeroData, getStorefront, getStorefrontTotals, goodStockSql,
    type ShopDirectoryItem, type ShopHeroData, type StorefrontCard,
} from "@/lib/marteoshop/storefront";

// marteoShop-ის მთავარი გვერდის (/shop) მონაცემები: ზედა ნაწილი (loadShopHomeTop) და რიგები (loadShopHomeRows).
// ორი ცალკე კავშირია, რომ ერთად ჩაიტვირთოს; თითოეული ნაწილი Promise-ია და გვერდი მას თავის Suspense-ში ელოდება.

/**
 * ჯერ მხოლოდ ადმინისთვის. გვერდი შემოწმებას თავად აღარ ელოდება (თორემ ლოგოზე / ფილტრზე დაჭერისას ~1 წამი არაფერი
 * იცვლება) — ბაზის ყველა მოთხოვნა ამ შემოწმების შემდეგ იწყება, ასე რომ მონაცემი სხვას არ მიუვა; სხვისთვის ნაწილები 404-ს აგდებს.
 */
const requireShopAdmin = () => getAdminUser().then(user => { if (!user) notFound(); });

export type ShopHomeTopData = {
    totals: Promise<{ shops: number; products: number }>;
    hero: Promise<ShopHeroData>;
    // კატეგორიების ზოლის ციფრები და სულ რამდენი პროდუქტი ჩანს (0 → „პროდუქტი ვერ მოიძებნა“).
    // მხოლოდ სუფთა მთავარზე (ფილტრის გვერდებზე ციფრებს StorefrontBrowser თავად ითვლის).
    chips: Promise<{ counts: Record<string, number>; total: number }> | null;
    directory: Promise<ShopDirectoryItem[]> | null;
};

/**
 * მთავარი გვერდის ზედა ნაწილი (ლაიმისფერი ზოლი, ჰერო, კატეგორიები, ?view=shops-ზე მაღაზიების სია).
 * რიგებისგან (home-rows.ts) ცალკე კავშირია, რომ ორივე ერთად ჩაიტვირთოს. თითოეული ნაწილი თავის Suspense-ში იხატება.
 */
export const loadShopHomeTop = cache((mode: "home" | "shops" | "browse"): ShopHomeTopData => {
    const reader = createPgReader();
    const allowed = requireShopAdmin();
    const totals = allowed.then(() => getStorefrontTotals(reader));
    const hero = allowed.then(() => getShopHeroData(reader));
    const directory = mode === "shops" ? allowed.then(() => getShopDirectory(reader)) : null;
    const chips = mode !== "home" ? null
        : allowed.then(() => getStorefront(reader, { category: "", q: "", page: 1, limit: 1 })).then(data => ({ counts: data.counts, total: data.total }));
    const pending: Promise<unknown>[] = [totals, hero, chips, directory].filter(promise => promise !== null);
    for (const promise of pending) promise.catch(() => undefined);
    void Promise.allSettled(pending).then(() => reader.$disconnect());
    return { totals, hero, chips, directory };
});

/* ───────── რიგები ───────── */

type Reader = { $queryRaw<T>(statement: Sql): Promise<T> };

// ერთ რიგში მაქსიმუმ ამდენი პროდუქტი (დანარჩენი „ყველას ნახვა“-ზეა).
const ROW_LIMIT = 12;

/** მაღაზიის „ვიტრინა“: ფონი, ლოგო, სახელი, ხილული პროდუქტების რაოდენობა და ბოლო 3 პროდუქტის მთავარი ფოტო. */
export type ShopWindow = {
    name: string; slug: string; logoUrl: string | null; coverUrl: string | null;
    products: number; photos: string[];
};

export type ShopHomeRows = {
    sale: { items: StorefrontCard[]; total: number };
    fresh: StorefrontCard[];
    liked: StorefrontCard[];
    lowStock: StorefrontCard[];
    shops: ShopWindow[];
    // „ყველა პროდუქტი“: ცოტა პროდუქტი მყიდველის ინტერესებით + ჯამი; სრული სია /shop/all-ზეა.
    all: { items: StorefrontCard[]; total: number };
};

/** რიგები ცალ-ცალკე Promise-ებად: გვერდი თითოეულს თავის Suspense-ში ელოდება და რიგი მზადებისთანავე ჩანს. */
export type ShopHomeRowsData = {
    sale: Promise<ShopHomeRows["sale"]>;
    fresh: Promise<StorefrontCard[]>;
    liked: Promise<StorefrontCard[]>;
    shops: Promise<ShopWindow[]>;
    lowStock: Promise<StorefrontCard[]>;
    all: Promise<ShopHomeRows["all"]>;
};

/**
 * მთავარი გვერდის რიგები. ყველა იმავე წესით ითვლის, რასაც ბადე (დაუმალავი და მარაგით). ცარიელ რიგს გვერდი არ ხატავს.
 * „ბოლო ცალები“ იმ პროდუქტებს არ იმეორებს, რომლებიც უკვე ფასდაკლებაშია.
 * ერთი კავშირია (max 1), ამიტომ მოთხოვნები რიგრიგობით მიდის — იმავე თანმიმდევრობით, რაც გვერდზე (ზემოდან ქვემოთ ივსება).
 * cache: ერთი მოთხოვნის (request) ფარგლებში ყველა რიგი ერთსა და იმავე Promise-ებს იღებს.
 */
export const loadShopHomeRows = cache((): ShopHomeRowsData => {
    const reader = createPgReader();
    const allowed = requireShopAdmin();
    const base = { category: "", q: "", page: 1, limit: ROW_LIMIT };
    const saleFront = allowed.then(() => getStorefront(reader, { ...base, order: "sale" }));
    const sale = saleFront.then(data => ({ items: data.items, total: data.total }));
    const fresh = allowed.then(() => getStorefront(reader, { ...base, order: "new" })).then(data => data.items);
    const liked = allowed.then(() => getStorefront(reader, { ...base, order: "liked", limit: 10 })).then(data => data.items);
    const shops = allowed.then(() => getShopWindows(reader));
    const lowStock = Promise.all([saleFront, allowed.then(() => getStorefront(reader, { ...base, order: "lowStock", limit: ROW_LIMIT * 2 }))])
        .then(([saleData, data]) => {
            const onSale = new Set(saleData.items.map(item => item.id));
            return data.items.filter(item => !onSale.has(item.id)).slice(0, ROW_LIMIT);
        });
    // „ყველა პროდუქტი“: მყიდველის ინტერესებით (კალათა, შენახულები, ნანახი კატეგორიები).
    const all = allowed.then(() => getShopInterests(reader))
        .then(interests => getStorefront(reader, { ...base, order: "forYou", interests }))
        .then(data => ({ items: data.items, total: data.total }));
    const rows = { sale, fresh, liked, shops, lowStock, all };
    const pending = Object.values(rows);
    // შეცდომას რიგის Suspense / error boundary დაიჭერს; აქ მხოლოდ „დაუმუშავებელი შეცდომის“ ხმაური ქრება.
    for (const promise of pending) promise.catch(() => undefined);
    void Promise.allSettled(pending).then(() => reader.$disconnect());
    return rows;
});

/** ვიტრინები: მხოლოდ მაღაზიები, რომლებსაც ხილული პროდუქტი აქვს; ჯერ ყველაზე მეტი პროდუქტით. */
async function getShopWindows(reader: Reader): Promise<ShopWindow[]> {
    return reader.$queryRaw<ShopWindow[]>(sql`
        WITH visible AS (
            SELECT DISTINCT sp.id, sp."businessId", sp."publishedAt"
            FROM "ShopProductVariant" v JOIN "ShopProduct" sp ON sp.id = v."shopProductId"
            WHERE sp."hiddenAt" IS NULL AND ${goodStockSql} > 0
        ), shops AS (
            SELECT "businessId", count(*)::int products FROM visible GROUP BY 1 ORDER BY 2 DESC LIMIT 10
        )
        SELECT b.name, b."shopSlug" slug, b."logoUrl", b."shopCoverUrl" "coverUrl", s.products,
            -- ბოლო 3 პროდუქტი, რომელსაც ფოტო აქვს (თითოს მთავარი ფოტო).
            coalesce((SELECT array_agg(x.url ORDER BY x."publishedAt" DESC) FROM (
                SELECT vis."publishedAt", ph.url FROM visible vis
                CROSS JOIN LATERAL (SELECT p.url FROM "ShopProductColor" c
                    JOIN "ShopProductPhoto" p ON p."colorId" = c.id
                    WHERE c."shopProductId" = vis.id ORDER BY c.position, p.position LIMIT 1) ph
                WHERE vis."businessId" = s."businessId"
                ORDER BY vis."publishedAt" DESC LIMIT 3) x), '{}') photos
        FROM shops s JOIN "Business" b ON b.id = s."businessId"
        WHERE b."shopSlug" IS NOT NULL
        ORDER BY s.products DESC, b.name
    `);
}
