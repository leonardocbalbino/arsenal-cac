-- AlterTable
ALTER TABLE "municoes" ADD COLUMN "sessaoTreinoId" TEXT;

-- AddForeignKey
ALTER TABLE "municoes" ADD CONSTRAINT "municoes_sessaoTreinoId_fkey" FOREIGN KEY ("sessaoTreinoId") REFERENCES "sessoes_treino"("id") ON DELETE CASCADE ON UPDATE CASCADE;
