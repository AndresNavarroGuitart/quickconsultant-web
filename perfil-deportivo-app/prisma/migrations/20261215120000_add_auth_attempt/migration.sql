-- CreateEnum
CREATE TYPE "AuthAttemptKind" AS ENUM ('LOGIN', 'SIGNUP');

-- CreateTable
CREATE TABLE "AuthAttempt" (
    "id" BIGSERIAL NOT NULL,
    "kind" "AuthAttemptKind" NOT NULL,
    "emailHash" TEXT NOT NULL,
    "ipHash" TEXT,
    "success" BOOLEAN NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuthAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "AuthAttempt_emailHash_createdAt_idx" ON "AuthAttempt"("emailHash", "createdAt");

-- CreateIndex
CREATE INDEX "AuthAttempt_ipHash_createdAt_idx" ON "AuthAttempt"("ipHash", "createdAt");

-- CreateIndex
CREATE INDEX "AuthAttempt_createdAt_idx" ON "AuthAttempt"("createdAt");

-- La tabla solo la usa el servidor (Prisma): nadie la lee por la API de Supabase.
ALTER TABLE "AuthAttempt" ENABLE ROW LEVEL SECURITY;
-- Y sin privilegios para los roles de la API (si existen: en una base local de pruebas no están).
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE "AuthAttempt" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "AuthAttempt" FROM authenticated;
  END IF;
END $$;
