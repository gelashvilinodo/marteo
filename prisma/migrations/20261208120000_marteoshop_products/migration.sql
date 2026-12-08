-- marteoShop: მაღაზიის პროდუქტები, ფერები, ფოტოები და ვარიანტები.
-- მხოლოდ ახალი ცხრილებია; არსებულ ცხრილებსა და მონაცემებს არ ეხება.
-- მარაგის პროდუქტის ან მასალის წაშლისას მისი მაღაზიის ვარიანტიც იშლება (CASCADE), რომ წაშლა არ დაიბლოკოს.

CREATE TABLE "ShopProduct" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "brand" TEXT,
    "hiddenAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ShopProduct_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ShopProductColor" (
    "id" TEXT NOT NULL,
    "shopProductId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "hex" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ShopProductColor_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ShopProductColor_hex_check" CHECK ("hex" ~ '^#[0-9a-f]{6}$')
);

CREATE TABLE "ShopProductPhoto" (
    "id" TEXT NOT NULL,
    "colorId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ShopProductPhoto_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ShopProductVariant" (
    "id" TEXT NOT NULL,
    "shopProductId" TEXT NOT NULL,
    "colorId" TEXT NOT NULL,
    "inventoryItemId" TEXT,
    "materialId" TEXT,
    "size" TEXT,
    "price" DECIMAL(12,2) NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "ShopProductVariant_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ShopProductVariant_source_check" CHECK (num_nonnulls("inventoryItemId", "materialId") = 1),
    CONSTRAINT "ShopProductVariant_price_check" CHECK ("price" >= 0)
);

CREATE INDEX "ShopProduct_businessId_createdAt_idx" ON "ShopProduct"("businessId", "createdAt");
CREATE INDEX "ShopProduct_category_idx" ON "ShopProduct"("category");
CREATE INDEX "ShopProductColor_shopProductId_position_idx" ON "ShopProductColor"("shopProductId", "position");
CREATE INDEX "ShopProductPhoto_colorId_position_idx" ON "ShopProductPhoto"("colorId", "position");
CREATE UNIQUE INDEX "ShopProductVariant_inventoryItemId_key" ON "ShopProductVariant"("inventoryItemId");
CREATE UNIQUE INDEX "ShopProductVariant_materialId_key" ON "ShopProductVariant"("materialId");
CREATE INDEX "ShopProductVariant_shopProductId_idx" ON "ShopProductVariant"("shopProductId");
CREATE INDEX "ShopProductVariant_colorId_position_idx" ON "ShopProductVariant"("colorId", "position");

ALTER TABLE "ShopProduct" ADD CONSTRAINT "ShopProduct_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopProductColor" ADD CONSTRAINT "ShopProductColor_shopProductId_fkey" FOREIGN KEY ("shopProductId") REFERENCES "ShopProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopProductPhoto" ADD CONSTRAINT "ShopProductPhoto_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "ShopProductColor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopProductVariant" ADD CONSTRAINT "ShopProductVariant_shopProductId_fkey" FOREIGN KEY ("shopProductId") REFERENCES "ShopProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopProductVariant" ADD CONSTRAINT "ShopProductVariant_colorId_fkey" FOREIGN KEY ("colorId") REFERENCES "ShopProductColor"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopProductVariant" ADD CONSTRAINT "ShopProductVariant_inventoryItemId_fkey" FOREIGN KEY ("inventoryItemId") REFERENCES "InventoryItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopProductVariant" ADD CONSTRAINT "ShopProductVariant_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "Material"("id") ON DELETE CASCADE ON UPDATE CASCADE;
