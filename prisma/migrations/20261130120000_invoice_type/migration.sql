-- ინვოისის ტიპი: ბიზნესის პარამეტრებში ირჩევა, შეკვეთის შექმნისას შეკვეთაზე ინახება,
-- რომ პარამეტრის მოგვიანებით შეცვლამ ძველი შეკვეთების ინვოისი და QR გვერდი არ შეცვალოს.
ALTER TABLE "Business"
    ADD COLUMN "invoiceType" TEXT NOT NULL DEFAULT 'PRICED';

ALTER TABLE "Business"
    ADD CONSTRAINT "Business_invoiceType_check" CHECK ("invoiceType" IN ('PRICED', 'NO_PRICES'));

ALTER TABLE "Order"
    ADD COLUMN "invoiceType" TEXT NOT NULL DEFAULT 'PRICED';

ALTER TABLE "Order"
    ADD CONSTRAINT "Order_invoiceType_check" CHECK ("invoiceType" IN ('PRICED', 'NO_PRICES'));
