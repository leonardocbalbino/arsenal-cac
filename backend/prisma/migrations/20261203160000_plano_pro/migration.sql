-- AlterTable
ALTER TABLE "usuarios" ADD COLUMN "proAte" TIMESTAMP(3), ADD COLUMN "asaasCustomerId" TEXT, ADD COLUMN "asaasSubscriptionId" TEXT, ADD COLUMN "assinaturaCiclo" TEXT;

-- AlterTable
ALTER TABLE "municoes" ADD COLUMN "valor" DOUBLE PRECISION;
