-- Document Publishing: Published Documents.
-- CreateTable
CREATE TABLE "document_publishing"."document" (
    "id" UUID NOT NULL,
    "file_key" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "subject_id" TEXT NOT NULL,
    "academic_year" INTEGER NOT NULL,
    "document_type" TEXT NOT NULL,
    "contributor_id" UUID,
    "published_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "document_subject_id_idx" ON "document_publishing"."document"("subject_id");

-- CreateIndex
CREATE INDEX "document_contributor_id_idx" ON "document_publishing"."document"("contributor_id");
