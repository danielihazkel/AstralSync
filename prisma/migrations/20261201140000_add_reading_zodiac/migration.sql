-- Zodiac a stored natal reading was written for ("tropical", or
-- "sidereal:<ayanamsa>"), made part of the cache key so the tropical and the
-- sidereal reading of one chart live side by side. As with the language
-- column, the new unique index is created before the old one is dropped:
-- the old index is the leftmost index for a foreign key, and MySQL refuses
-- to drop it until a replacement exists.

-- AlterTable
ALTER TABLE `reading` ADD COLUMN `zodiac` VARCHAR(24) NOT NULL DEFAULT 'tropical';
ALTER TABLE `reading_archive` ADD COLUMN `zodiac` VARCHAR(24) NOT NULL DEFAULT 'tropical';

-- CreateIndex
CREATE UNIQUE INDEX `reading_astro_snapshot_id_generator_lang_zodiac_key` ON `reading`(`astro_snapshot_id`, `generator`, `lang`, `zodiac`);

-- DropIndex
DROP INDEX `reading_astro_snapshot_id_generator_lang_key` ON `reading`;
