-- CreateTable
CREATE TABLE "discovery"."document" (
    "id" UUID NOT NULL,
    "subject_id" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "document_type" TEXT NOT NULL,
    "academic_year" INTEGER NOT NULL,
    "published_at" TIMESTAMPTZ(3) NOT NULL,
    "contributor" TEXT,

    CONSTRAINT "document_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "document_subject_id_idx" ON "discovery"."document"("subject_id");
