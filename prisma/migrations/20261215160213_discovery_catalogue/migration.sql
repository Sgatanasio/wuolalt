-- CreateTable
CREATE TABLE "discovery"."university" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "university_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discovery"."degree" (
    "id" TEXT NOT NULL,
    "university_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "degree_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "discovery"."subject" (
    "id" TEXT NOT NULL,
    "degree_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "year_of_study" INTEGER,

    CONSTRAINT "subject_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "degree_university_id_idx" ON "discovery"."degree"("university_id");

-- CreateIndex
CREATE INDEX "subject_degree_id_idx" ON "discovery"."subject"("degree_id");
