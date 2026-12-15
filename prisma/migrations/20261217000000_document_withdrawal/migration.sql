-- Document Publishing: withdrawing a Document erases its details (ADR-0001).
ALTER TABLE "document_publishing"."document"
    ADD COLUMN "state" TEXT NOT NULL DEFAULT 'published',
    ADD COLUMN "withdrawn_at" TIMESTAMPTZ(3),
    ADD COLUMN "withdrawal_reason" TEXT,
    ALTER COLUMN "file_key" DROP NOT NULL,
    ALTER COLUMN "title" DROP NOT NULL,
    ALTER COLUMN "subject_id" DROP NOT NULL,
    ALTER COLUMN "academic_year" DROP NOT NULL,
    ALTER COLUMN "document_type" DROP NOT NULL,
    ALTER COLUMN "published_at" DROP NOT NULL;

-- A Published Document has all its details and a PDF; a Withdrawn one keeps none of them.
-- Its file key stays only until the PDF has been erased.
ALTER TABLE "document_publishing"."document"
    ADD CONSTRAINT "document_state_check" CHECK (
        ("state" = 'published'
            AND "file_key" IS NOT NULL AND "title" IS NOT NULL AND "subject_id" IS NOT NULL
            AND "academic_year" IS NOT NULL AND "document_type" IS NOT NULL
            AND "published_at" IS NOT NULL
            AND "withdrawn_at" IS NULL AND "withdrawal_reason" IS NULL)
        OR
        ("state" = 'withdrawn'
            AND "title" IS NULL AND "description" IS NULL AND "subject_id" IS NULL
            AND "academic_year" IS NULL AND "document_type" IS NULL
            AND "contributor_id" IS NULL AND "published_at" IS NULL
            AND "withdrawn_at" IS NOT NULL)
    );

-- CreateIndex
CREATE INDEX "document_state_file_key_idx" ON "document_publishing"."document"("state", "file_key");

-- A Withdrawn Document never becomes Published again.
CREATE FUNCTION "document_publishing"."withdrawal_is_final"() RETURNS trigger AS $$
BEGIN
    IF OLD."state" = 'withdrawn' AND NEW."state" <> 'withdrawn' THEN
        RAISE EXCEPTION 'a Withdrawn Document never becomes Published again';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "document_withdrawal_is_final"
    BEFORE UPDATE ON "document_publishing"."document"
    FOR EACH ROW EXECUTE FUNCTION "document_publishing"."withdrawal_is_final"();
