-- დაგეგმილი გაგზავნის დღე შეკვეთაზე. ორივე სვეტი ცარიელია ძველ შეკვეთებზე: მათი ქცევა არ იცვლება.
ALTER TABLE "Order" ADD COLUMN "scheduledShipDate" DATE;
ALTER TABLE "Order" ADD COLUMN "scheduleRemindedOn" DATE;

CREATE INDEX "Order_businessId_scheduledShipDate_idx" ON "Order"("businessId", "scheduledShipDate");
