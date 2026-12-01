-- Language of every stored AI generation, made part of each cache key so
-- English and Hebrew text live side by side. New unique indexes are created
-- before the old ones are dropped: each old index is the leftmost index for
-- a foreign key, and MySQL refuses to drop it until a replacement exists.

-- AlterTable
ALTER TABLE `reading` ADD COLUMN `lang` VARCHAR(5) NOT NULL DEFAULT 'en';
ALTER TABLE `reading_archive` ADD COLUMN `lang` VARCHAR(5) NOT NULL DEFAULT 'en';
ALTER TABLE `forecast` ADD COLUMN `lang` VARCHAR(5) NOT NULL DEFAULT 'en';
ALTER TABLE `synastry_reading` ADD COLUMN `lang` VARCHAR(5) NOT NULL DEFAULT 'en';

-- CreateIndex
CREATE UNIQUE INDEX `reading_astro_snapshot_id_generator_lang_key` ON `reading`(`astro_snapshot_id`, `generator`, `lang`);
CREATE UNIQUE INDEX `forecast_profile_id_mode_kind_period_start_lang_key` ON `forecast`(`profile_id`, `mode`, `kind`, `period_start`, `lang`);
CREATE UNIQUE INDEX `synastry_reading_profile_a_id_profile_b_id_lang_key` ON `synastry_reading`(`profile_a_id`, `profile_b_id`, `lang`);

-- DropIndex
DROP INDEX `reading_astro_snapshot_id_generator_key` ON `reading`;
DROP INDEX `forecast_profile_id_mode_kind_period_start_key` ON `forecast`;
DROP INDEX `synastry_reading_profile_a_id_profile_b_id_key` ON `synastry_reading`;
