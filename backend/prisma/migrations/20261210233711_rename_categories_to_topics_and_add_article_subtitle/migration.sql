
-- Rename categories table to topics
ALTER TABLE "categories" RENAME TO "topics";

-- Rename primary key constraint
ALTER TABLE "topics"
RENAME CONSTRAINT "categories_pkey" TO "topics_pkey";

-- Rename existing unique indexes
ALTER INDEX "categories_name_key" RENAME TO "topics_name_key";
ALTER INDEX "categories_slug_key" RENAME TO "topics_slug_key";

-- Rename article category column to topic_id
ALTER TABLE "articles"
RENAME COLUMN "category_id" TO "topic_id";

-- Rename existing foreign key constraint
ALTER TABLE "articles"
RENAME CONSTRAINT "articles_category_id_fkey"
TO "articles_topic_id_fkey";

-- Rename existing article topic index
ALTER INDEX "articles_category_id_idx"
RENAME TO "articles_topic_id_idx";

-- Add nullable article subtitle
ALTER TABLE "articles"
ADD COLUMN "subtitle" VARCHAR(200);
