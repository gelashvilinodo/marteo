-- marteoShop: გაყიდვის მონაცემები (მყიდველს არ უჩანს) — იურიდიული პირი და ჩარიცხვის ანგარიში. ყველა არასავალდებულოა.
ALTER TABLE "Business" ADD COLUMN "shopLegalType" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopLegalName" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopLegalCode" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopLegalAddress" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopVatPayer" BOOLEAN;
ALTER TABLE "Business" ADD COLUMN "shopIban" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopAccountHolder" TEXT;
ALTER TABLE "Business" ADD CONSTRAINT "Business_shopLegalType_check" CHECK ("shopLegalType" IS NULL OR "shopLegalType" IN ('IE', 'LLC', 'OTHER'));
