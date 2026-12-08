// marteoShop-ის ერთიანი კატეგორიები: ორი დონე, გამყიდველი მხოლოდ ირჩევს.
// ბაზაში ინახება ქვეკატეგორიის გასაღები ("clothing/t-shirts"), ამიტომ წარწერის შეცვლა უსაფრთხოა,
// გასაღების შეცვლა კი მხოლოდ ბაზის განახლებასთან ერთად.

export type ShopSubcategory = { key: string; label: string };
export type ShopCategory = { key: string; label: string; children: readonly ShopSubcategory[] };

const group = (key: string, label: string, children: ReadonlyArray<readonly [string, string]>): ShopCategory => ({
    key,
    label,
    children: children.map(([childKey, childLabel]) => ({ key: `${key}/${childKey}`, label: childLabel })),
});

export const SHOP_CATEGORIES: readonly ShopCategory[] = [
    group("clothing", "ტანსაცმელი", [
        ["t-shirts", "მაისურები"],
        ["shirts", "პერანგები"],
        ["hoodies-sweaters", "ჰუდები და სვიტერები"],
        ["jackets", "ქურთუკები"],
        ["jeans-trousers", "ჯინსები და შარვლები"],
        ["dresses", "კაბები"],
        ["skirts", "ქვედაბოლოები"],
        ["sportswear", "სპორტული ტანსაცმელი"],
        ["underwear-sleepwear", "საცვალი და ღამის ტანსაცმელი"],
        ["other", "სხვა ტანსაცმელი"],
    ]),
    group("shoes", "ფეხსაცმელი", [
        ["sneakers", "კედები"],
        ["shoes", "ფეხსაცმელი"],
        ["boots", "ჩექმები"],
        ["sandals-slippers", "სანდლები და ჩუსტები"],
    ]),
    group("bags", "ჩანთები", [
        ["handbags", "ხელჩანთები"],
        ["shoulder-bags", "მხრის ჩანთები"],
        ["backpacks", "ზურგჩანთები"],
        ["wallets", "საფულეები"],
        ["travel-bags", "სამგზავრო ჩანთები"],
        ["other", "სხვა ჩანთები"],
    ]),
    group("accessories", "აქსესუარები", [
        ["jewelry", "სამკაულები"],
        ["watches", "საათები"],
        ["sunglasses", "სათვალეები"],
        ["belts", "ქამრები"],
        ["hats-scarves", "ქუდები და შარფები"],
        ["hair", "თმის აქსესუარები"],
        ["other", "სხვა აქსესუარები"],
    ]),
    group("beauty", "სილამაზე და მოვლა", [
        ["makeup", "კოსმეტიკა"],
        ["skin-care", "კანის მოვლა"],
        ["hair-care", "თმის მოვლა"],
        ["fragrance", "სუნამოები"],
    ]),
    group("home", "სახლი და დეკორი", [
        ["candles", "სანთლები"],
        ["decor", "დეკორი"],
        ["tableware", "ჭურჭელი"],
        ["kitchen", "სამზარეულო"],
        ["textiles", "საშინაო ტექსტილი"],
        ["other", "სხვა სახლისთვის"],
    ]),
    group("kids", "ბავშვები", [
        ["clothing", "ბავშვის ტანსაცმელი"],
        ["toys", "სათამაშოები"],
        ["other", "სხვა ბავშვებისთვის"],
    ]),
    group("pets", "ცხოველები", [
        ["dogs", "ძაღლისთვის"],
        ["cats", "კატისთვის"],
        ["other", "სხვა ცხოველებისთვის"],
    ]),
    group("electronics", "ელექტრონიკა", [
        ["phone-accessories", "ტელეფონის აქსესუარები"],
        ["devices", "ტექნიკა"],
        ["other", "სხვა ელექტრონიკა"],
    ]),
    group("stationery", "საკანცელარიო და წიგნები", [
        ["stationery", "საკანცელარიო"],
        ["books", "წიგნები"],
    ]),
    group("gifts", "ხელნაკეთი და საჩუქრები", [
        ["handmade", "ხელნაკეთი ნივთები"],
        ["gifts", "საჩუქრები"],
        ["holiday", "სადღესასწაულო"],
    ]),
    group("materials", "მასალები ხელსაქმისთვის", [
        ["fabric", "ქსოვილი"],
        ["yarn-thread", "ძაფი და ნართი"],
        ["hardware", "ფურნიტურა"],
        ["candle-supplies", "სანთლის მასალა"],
        ["other", "სხვა მასალა"],
    ]),
    group("other", "სხვა", [
        ["other", "სხვა"],
    ]),
];

const SUBCATEGORIES = new Map(
    SHOP_CATEGORIES.flatMap(category => category.children.map(child => [child.key, { category, child }] as const)),
);

export function isShopCategory(key: unknown): key is string {
    return typeof key === "string" && SUBCATEGORIES.has(key);
}

/** "ტანსაცმელი → მაისურები"; უცნობი გასაღებისთვის null. */
export function shopCategoryLabel(key: string) {
    const found = SUBCATEGORIES.get(key);
    return found ? `${found.category.label} → ${found.child.label}` : null;
}

// ძირითადი კატეგორიის ხატულა (Solar ნაკრები) მენიუსთვის.
export const SHOP_CATEGORY_ICONS: Record<string, string> = {
    clothing: "solar:t-shirt-linear",
    shoes: "solar:sport-shoe-linear",
    bags: "solar:bag-3-linear",
    accessories: "solar:glasses-linear",
    beauty: "solar:cosmetic-linear",
    home: "solar:sofa-2-linear",
    kids: "solar:balloon-linear",
    pets: "solar:paw-linear",
    electronics: "solar:devices-linear",
    stationery: "solar:notebook-linear",
    gifts: "solar:gift-linear",
    materials: "solar:scissors-linear",
    other: "solar:widget-4-linear",
};
