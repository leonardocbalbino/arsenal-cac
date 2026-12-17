-- Preferências de comunicação
ALTER TABLE "usuarios" ADD COLUMN "receberMarketing" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "usuarios" ADD COLUMN "alertasEmail" BOOLEAN NOT NULL DEFAULT true;

-- Caixa de avisos
CREATE TABLE "notificacoes" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "corpo" TEXT NOT NULL,
    "link" TEXT,
    "campanhaId" TEXT,
    "lidaEm" TIMESTAMP(3),
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "notificacoes_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "notificacoes_usuarioId_criadoEm_idx" ON "notificacoes"("usuarioId", "criadoEm");

-- Campanhas
CREATE TABLE "campanhas" (
    "id" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "titulo" TEXT NOT NULL,
    "corpo" TEXT NOT NULL,
    "link" TEXT,
    "canais" TEXT[],
    "publico" TEXT NOT NULL,
    "emails" TEXT[],
    "status" TEXT NOT NULL DEFAULT 'ENVIANDO',
    "destinatarios" INTEGER NOT NULL DEFAULT 0,
    "enviadosEmail" INTEGER NOT NULL DEFAULT 0,
    "enviadosPush" INTEGER NOT NULL DEFAULT 0,
    "enviadosApp" INTEGER NOT NULL DEFAULT 0,
    "falhas" INTEGER NOT NULL DEFAULT 0,
    "erro" TEXT,
    "criadoPorEmail" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "concluidaEm" TIMESTAMP(3),
    CONSTRAINT "campanhas_pkey" PRIMARY KEY ("id")
);

-- Tokens de push
CREATE TABLE "push_tokens" (
    "id" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "plataforma" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "push_tokens_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "push_tokens_token_key" ON "push_tokens"("token");

-- Logs
CREATE TABLE "log_eventos" (
    "id" TEXT NOT NULL,
    "nivel" TEXT NOT NULL,
    "origem" TEXT NOT NULL,
    "mensagem" TEXT NOT NULL,
    "status" INTEGER,
    "metodo" TEXT,
    "rota" TEXT,
    "usuarioId" TEXT,
    "email" TEXT,
    "plataforma" TEXT,
    "versaoApp" TEXT,
    "detalhes" JSONB,
    "stack" TEXT,
    "criadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "log_eventos_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "log_eventos_criadoEm_idx" ON "log_eventos"("criadoEm");
CREATE INDEX "log_eventos_nivel_criadoEm_idx" ON "log_eventos"("nivel", "criadoEm");

ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "notificacoes" ADD CONSTRAINT "notificacoes_campanhaId_fkey" FOREIGN KEY ("campanhaId") REFERENCES "campanhas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "push_tokens" ADD CONSTRAINT "push_tokens_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "usuarios"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Mensagens automáticas
CREATE TABLE "regras_automaticas" (
    "gatilho" TEXT NOT NULL,
    "ativo" BOOLEAN NOT NULL DEFAULT false,
    "dias" INTEGER NOT NULL DEFAULT 0,
    "canais" TEXT[],
    "tipo" TEXT NOT NULL DEFAULT 'AVISO',
    "titulo" TEXT NOT NULL,
    "corpo" TEXT NOT NULL,
    "link" TEXT,
    "atualizadoEm" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "regras_automaticas_pkey" PRIMARY KEY ("gatilho")
);
CREATE TABLE "envios_automaticos" (
    "id" TEXT NOT NULL,
    "gatilho" TEXT NOT NULL,
    "usuarioId" TEXT NOT NULL,
    "chave" TEXT NOT NULL,
    "enviadoEm" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "envios_automaticos_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "envios_automaticos_gatilho_usuarioId_chave_key" ON "envios_automaticos"("gatilho", "usuarioId", "chave");
CREATE INDEX "envios_automaticos_gatilho_enviadoEm_idx" ON "envios_automaticos"("gatilho", "enviadoEm");
ALTER TABLE "envios_automaticos" ADD CONSTRAINT "envios_automaticos_gatilho_fkey" FOREIGN KEY ("gatilho") REFERENCES "regras_automaticas"("gatilho") ON DELETE CASCADE ON UPDATE CASCADE;
