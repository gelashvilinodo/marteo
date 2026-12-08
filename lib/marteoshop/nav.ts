// ზოგადი ნავიგაცია ჰედერში (კატეგორიები ბურგერ მენიუშია). ეს გვერდები ჯერ არ არის აწყობილი:
// ბმული /shop?view=<key> ჯერ ყველა პროდუქტს აჩვენებს და მხოლოდ აქტიურ პუნქტს მონიშნავს.
export const SHOP_NAV = [
    { view: "new", label: "ახალი დამატებული", icon: "solar:stars-linear" },
    { view: "sale", label: "ფასდაკლებები", icon: "solar:sale-linear" },
    { view: "popular", label: "პოპულარული", icon: "solar:fire-linear" },
    { view: "shops", label: "მაღაზიები", icon: "solar:shop-linear" },
] as const;
export type ShopNavView = (typeof SHOP_NAV)[number]["view"];
export const parseShopView = (value: unknown): ShopNavView | "" =>
    SHOP_NAV.find(item => item.view === value)?.view ?? "";
