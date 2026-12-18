-- marteoShop: მაღაზია შეკვეთას ადასტურებს. NULL — ჯერ არ დაუდასტურებია (მხოლოდ marteoShop-ის შეკვეთებზე აქვს აზრი).
-- SHOP_ORDER — გამყიდველის შეტყობინება ახალ marteoShop-ის შეკვეთაზე. მხოლოდ ცარიელი სვეტი და ახალი მნიშვნელობა.
ALTER TABLE "Order" ADD COLUMN "shopConfirmedAt" TIMESTAMP(3);
ALTER TYPE "NotificationKind" ADD VALUE 'SHOP_ORDER';
