-- Sign-in: Members, one-time codes, the rate-limit record and sessions.
-- CreateTable
CREATE TABLE "membership"."member" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "public_name" TEXT NOT NULL,
    "public_name_key" TEXT NOT NULL,
    "is_administrator" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "member_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership"."sign_in_code" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "code_hash" TEXT NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "sign_in_code_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership"."code_request" (
    "id" UUID NOT NULL,
    "email_hash" TEXT NOT NULL,
    "ip_hash" TEXT NOT NULL,
    "requested_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "code_request_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "membership"."session" (
    "token_hash" TEXT NOT NULL,
    "member_id" UUID NOT NULL,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("token_hash")
);

-- CreateIndex
CREATE UNIQUE INDEX "member_email_key" ON "membership"."member"("email");

-- CreateIndex
CREATE UNIQUE INDEX "member_public_name_key_key" ON "membership"."member"("public_name_key");

-- CreateIndex
CREATE INDEX "sign_in_code_email_idx" ON "membership"."sign_in_code"("email");

-- CreateIndex
CREATE INDEX "code_request_email_hash_requested_at_idx" ON "membership"."code_request"("email_hash", "requested_at");

-- CreateIndex
CREATE INDEX "code_request_ip_hash_requested_at_idx" ON "membership"."code_request"("ip_hash", "requested_at");

-- CreateIndex
CREATE INDEX "session_member_id_idx" ON "membership"."session"("member_id");

-- AddForeignKey
ALTER TABLE "membership"."session" ADD CONSTRAINT "session_member_id_fkey" FOREIGN KEY ("member_id") REFERENCES "membership"."member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

