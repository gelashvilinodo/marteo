-- marteoShop: მყიდველის დაგულებულები და კალათა. მხოლოდ ახალი ცხრილები.
CREATE TABLE "ShopFavorite" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "shopProductId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ShopFavorite_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ShopFavorite_customerId_shopProductId_key" ON "ShopFavorite"("customerId", "shopProductId");
CREATE INDEX "ShopFavorite_shopProductId_idx" ON "ShopFavorite"("shopProductId");
ALTER TABLE "ShopFavorite" ADD CONSTRAINT "ShopFavorite_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "ShopCustomer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopFavorite" ADD CONSTRAINT "ShopFavorite_shopProductId_fkey" FOREIGN KEY ("shopProductId") REFERENCES "ShopProduct"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ShopCartItem" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ShopCartItem_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ShopCartItem_quantity_check" CHECK ("quantity" BETWEEN 1 AND 999)
);
CREATE UNIQUE INDEX "ShopCartItem_customerId_variantId_key" ON "ShopCartItem"("customerId", "variantId");
CREATE INDEX "ShopCartItem_variantId_idx" ON "ShopCartItem"("variantId");
ALTER TABLE "ShopCartItem" ADD CONSTRAINT "ShopCartItem_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "ShopCustomer"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ShopCartItem" ADD CONSTRAINT "ShopCartItem_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "ShopProductVariant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
