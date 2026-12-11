-- marteoShop: ფასდაკლებული ფასი ვარიანტზე (ცარიელი = ფასდაკლება არ არის) და მაღაზიის ქავერის ფოტო.
-- პროცენტი არ ინახება: ფასიდან და ფასდაკლებული ფასიდან ითვლება.
ALTER TABLE "ShopProductVariant" ADD COLUMN "discountPrice" DECIMAL(12,2);
ALTER TABLE "ShopProductVariant" ADD CONSTRAINT "ShopProductVariant_discount_check"
    CHECK ("discountPrice" IS NULL OR ("discountPrice" > 0 AND "discountPrice" < "price"));

ALTER TABLE "Business" ADD COLUMN "shopCoverUrl" TEXT;
