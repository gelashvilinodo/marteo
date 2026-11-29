-- შეკვეთის ინვოისის ტიპი ბიზნესის პარამეტრს მიჰყვება, სანამ ინვოისს არ დაბეჭდავენ,
-- PDF-ად არ გადმოწერენ ან დაბეჭდილად არ მონიშნავენ. NULL = პარამეტრს მიჰყვება.
ALTER TABLE "Order"
    ALTER COLUMN "invoiceType" DROP NOT NULL,
    ALTER COLUMN "invoiceType" DROP DEFAULT;

-- ჯერ დაუბეჭდავი შეკვეთები პარამეტრს გაჰყვეს. დაბეჭდილებს ის ტიპი რჩებათ, რომლითაც დაიბეჭდა.
UPDATE "Order"
SET "invoiceType" = NULL
WHERE "lastPrintedInvoiceVersion" IS NULL;
