-- marteoShop: მყიდველის ყიდვა (ShopOrder) — ერთი ყიდვა = თითო მაღაზიას თავისი მართეოს შეკვეთა (Order."shopOrderId").
-- "items" = ნაყიდის ასლი მყიდველისთვის (მაღაზიის პროდუქტის სახელი, ფერი, ზომა, ფასი, ფოტო). "test" = სატესტო ყიდვა (რეალური გადახდა არ მომხდარა). მხოლოდ ახალი ცხრილი და ერთი ცარიელი სვეტი; არსებული შეკვეთები უცვლელია.
CREATE TABLE "ShopOrder" (
    "id" TEXT NOT NULL,
    "customerId" TEXT,
    "clientRequestId" TEXT NOT NULL,
    "firstName" TEXT NOT NULL,
    "lastName" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "zone" "DeliveryZone" NOT NULL,
    "address" TEXT NOT NULL,
    "comment" TEXT,
    "items" JSONB NOT NULL,
    "total" DECIMAL(12,2) NOT NULL,
    "test" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ShopOrder_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ShopOrder_total_check" CHECK ("total" >= 0)
);
CREATE UNIQUE INDEX "ShopOrder_customerId_clientRequestId_key" ON "ShopOrder"("customerId", "clientRequestId");
CREATE INDEX "ShopOrder_customerId_createdAt_idx" ON "ShopOrder"("customerId", "createdAt");
ALTER TABLE "ShopOrder" ADD CONSTRAINT "ShopOrder_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "ShopCustomer"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Order" ADD COLUMN "shopOrderId" TEXT;
CREATE INDEX "Order_shopOrderId_idx" ON "Order"("shopOrderId");
ALTER TABLE "Order" ADD CONSTRAINT "Order_shopOrderId_fkey" FOREIGN KEY ("shopOrderId") REFERENCES "ShopOrder"("id") ON DELETE SET NULL ON UPDATE CASCADE;
