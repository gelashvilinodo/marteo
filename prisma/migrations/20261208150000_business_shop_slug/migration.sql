-- marteoShop: ბიზნესის გვერდის მისამართი (/shop/<shopSlug>). ცარიელია, სანამ მფლობელი marteoShop-ს არ გახსნის.
ALTER TABLE "Business" ADD COLUMN "shopSlug" TEXT;
ALTER TABLE "Business" ADD CONSTRAINT "Business_shopSlug_format" CHECK ("shopSlug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND length("shopSlug") <= 48);
CREATE UNIQUE INDEX "Business_shopSlug_key" ON "Business"("shopSlug");
