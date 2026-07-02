-- CreateTable
CREATE TABLE "participants" (
    "id" SERIAL NOT NULL,
    "name" VARCHAR(50) NOT NULL,
    "sort" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "participants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "rankings" (
    "id" SERIAL NOT NULL,
    "participant_id" INTEGER NOT NULL,
    "date" TIMESTAMP NOT NULL,
    "fecha" VARCHAR(5) NOT NULL,
    "pts" INTEGER NOT NULL DEFAULT 0,
    "plenos" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "rankings_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "participants_name_key" ON "participants"("name");

-- CreateIndex
CREATE INDEX "rankings_date_idx" ON "rankings"("date");

-- CreateIndex
CREATE UNIQUE INDEX "rankings_participant_id_date_key" ON "rankings"("participant_id", "date");

-- AddForeignKey
ALTER TABLE "rankings" ADD CONSTRAINT "rankings_participant_id_fkey" FOREIGN KEY ("participant_id") REFERENCES "participants"("id") ON DELETE CASCADE ON UPDATE CASCADE;
