-- marteoShop: მაღაზიის პროფილი (მყიდველს მაღაზიის გვერდზე უჩანს). ყველა ველი არასავალდებულოა.
-- ბიზნესის საერთო phone / email / address (ინვოისისთვის) ცალკე რჩება.
ALTER TABLE "Business" ADD COLUMN "shopAbout" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopPhone" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopEmail" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopCity" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopAddress" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopInstagram" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopFacebook" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopTiktok" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopWebsite" TEXT;
ALTER TABLE "Business" ADD COLUMN "shopPolicy" TEXT;
