-- CreateTable
CREATE TABLE "academic_catalogue"."university" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "university_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_catalogue"."degree" (
    "id" TEXT NOT NULL,
    "university_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "degree_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "academic_catalogue"."subject" (
    "id" TEXT NOT NULL,
    "degree_id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "year_of_study" INTEGER,

    CONSTRAINT "subject_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "degree_university_id_idx" ON "academic_catalogue"."degree"("university_id");

-- CreateIndex
CREATE INDEX "subject_degree_id_idx" ON "academic_catalogue"."subject"("degree_id");

-- AddForeignKey
ALTER TABLE "academic_catalogue"."degree" ADD CONSTRAINT "degree_university_id_fkey" FOREIGN KEY ("university_id") REFERENCES "academic_catalogue"."university"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "academic_catalogue"."subject" ADD CONSTRAINT "subject_degree_id_fkey" FOREIGN KEY ("degree_id") REFERENCES "academic_catalogue"."degree"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
