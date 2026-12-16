import { SHOP_CATEGORIES } from "@/lib/marteoshop/categories";
import { getShopNewYearSeason } from "@/lib/seasonal/new-year";
import ShopInfoLine from "@/components/shop/ShopInfoLine";
import ShopHeroPlaceholder from "@/components/shop/ShopHeroPlaceholder";
import ShopCategoryChips from "@/components/shop/ShopCategoryChips";
import ShopHomeRows from "@/components/shop/home/ShopHomeRows";

// მთავარი გვერდის საერთო ნაწილები: გვერდიც (app/shop/(home)/page.tsx) და მისი loading.tsx იყენებს.

/** საახალწლო სლაიდის მონაცემები (თარიღით, ბაზის გარეშე) + სერვერის ახლანდელი დრო უკუთვლის პირველი რენდერისთვის. */
export function currentNewYear() {
    const now = new Date();
    const season = getShopNewYearSeason(now);
    return season ? { ...season, serverNow: now.getTime() } : null;
}

export type ShopNewYear = ReturnType<typeof currentNewYear>;

/** კატეგორიების ზოლის ჯგუფები; counts = null — ციფრები ჯერ მოდის. */
export const chipGroups = (counts: Record<string, number> | null) =>
    SHOP_CATEGORIES.map(item => ({ key: item.key, label: item.label, count: counts ? counts[item.key] ?? 0 : null }));

/** კატეგორიების ზოლის ჩონჩხი: სახელები უკვე ჩანს, ციფრების ადგილას მოციმციმე ზოლაკია. */
export function ChipsSkeleton() {
    return <ShopCategoryChips basePath="/shop" groups={chipGroups(null)} />;
}

/**
 * მთავარი გვერდი ბაზის მონაცემების გარეშე (loading.tsx — სხვა გვერდიდან გადმოსვლისას, სანამ გვერდი პასუხობს):
 * ლაიმისფერი ზოლი, საახალწლო სლაიდი, კატეგორიები და რიგების შესავალი ბარათები — ციფრებისა და ქარდების ადგილას ჩონჩხი.
 */
export function ShopHomeSkeleton() {
    return <>
        <ShopInfoLine />
        <ShopHeroPlaceholder newYear={currentNewYear()} />
        <ChipsSkeleton />
        <main className="mx-auto max-w-7xl px-4 pb-16 sm:px-6" aria-busy="true">
            <p role="status" className="sr-only">იტვირთება…</p>
            <ShopHomeRows />
        </main>
    </>;
}
