-- Document Publishing: messages to Contributors about an Administrator's action, until sent or
-- for 24 hours at most.
CREATE TABLE "document_publishing"."pending_message" (
    "id" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "subject" TEXT NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "pending_message_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "pending_message_created_at_idx" ON "document_publishing"."pending_message"("created_at");
