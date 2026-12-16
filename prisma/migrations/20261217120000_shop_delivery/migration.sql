-- marteoShop: მაღაზიის მიწოდება — ფასი ადგილების მიხედვით (ჩანაწერი არ არის = იქ არ აწვდის, 0 = უფასო)
-- და „უფასო მიწოდება X ₾-დან“ (NULL = ასეთი წესი არ აქვს). მხოლოდ ახალი ცხრილი და ერთი ცარიელი სვეტი.
ALTER TABLE "Business" ADD COLUMN "shopFreeDeliveryFrom" DECIMAL(12,2);
ALTER TABLE "Business" ADD CONSTRAINT "Business_shopFreeDeliveryFrom_check" CHECK ("shopFreeDeliveryFrom" IS NULL OR "shopFreeDeliveryFrom" > 0);

CREATE TABLE "ShopDeliveryRate" (
    "id" TEXT NOT NULL,
    "businessId" TEXT NOT NULL,
    "zone" "DeliveryZone" NOT NULL,
    "price" DECIMAL(12,2) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ShopDeliveryRate_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ShopDeliveryRate_price_check" CHECK ("price" >= 0 AND "price" <= 10000)
);
CREATE UNIQUE INDEX "ShopDeliveryRate_businessId_zone_key" ON "ShopDeliveryRate"("businessId", "zone");
ALTER TABLE "ShopDeliveryRate" ADD CONSTRAINT "ShopDeliveryRate_businessId_fkey" FOREIGN KEY ("businessId") REFERENCES "Business"("id") ON DELETE CASCADE ON UPDATE CASCADE;
