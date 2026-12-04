BEGIN;
ALTER TABLE "StripeSettings" ADD COLUMN "allowPromotionCodes" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "CourseCheckout" ADD COLUMN "allowPromotionCodes" BOOLEAN NOT NULL DEFAULT false;
COMMIT;
