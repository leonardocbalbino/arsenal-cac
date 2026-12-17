-- Cortesia Pro concedida pelo admin (separada do Pro pago) e data de nascimento (base opcional da habitualidade).
ALTER TABLE "usuarios" ADD COLUMN "dataNascimento" TIMESTAMP(3);
ALTER TABLE "usuarios" ADD COLUMN "cortesiaAte" TIMESTAMP(3);
ALTER TABLE "usuarios" ADD COLUMN "cortesiaMotivo" TEXT;
ALTER TABLE "usuarios" ADD COLUMN "cortesiaConcedidaEm" TIMESTAMP(3);
