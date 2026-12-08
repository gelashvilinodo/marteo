-- marteoShop: მყიდველის ანგარიში (ელფოსტა ან Google), სესიები და ელფოსტის შესვლის კოდები. მხოლოდ ახალი ცხრილები.
CREATE TABLE "ShopCustomer" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "googleSub" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastLoginAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ShopCustomer_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ShopCustomer_email_key" ON "ShopCustomer"("email");
CREATE UNIQUE INDEX "ShopCustomer_googleSub_key" ON "ShopCustomer"("googleSub");

CREATE TABLE "ShopCustomerSession" (
    "id" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ShopCustomerSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "ShopCustomerSession_tokenHash_key" ON "ShopCustomerSession"("tokenHash");
CREATE INDEX "ShopCustomerSession_customerId_idx" ON "ShopCustomerSession"("customerId");
ALTER TABLE "ShopCustomerSession" ADD CONSTRAINT "ShopCustomerSession_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES "ShopCustomer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "ShopLoginCode" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "codeHash" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "usedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ShopLoginCode_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "ShopLoginCode_email_createdAt_idx" ON "ShopLoginCode"("email", "createdAt");
