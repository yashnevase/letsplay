-- DropForeignKey
ALTER TABLE `matches` DROP FOREIGN KEY `matches_home_registration_id_fkey`;

-- DropForeignKey
ALTER TABLE `matches` DROP FOREIGN KEY `matches_away_registration_id_fkey`;

-- AlterTable
ALTER TABLE `matches` ADD COLUMN `away_source_match_id` VARCHAR(191) NULL,
    ADD COLUMN `home_source_match_id` VARCHAR(191) NULL,
    MODIFY `home_registration_id` VARCHAR(191) NULL,
    MODIFY `away_registration_id` VARCHAR(191) NULL;

-- AddForeignKey
ALTER TABLE `matches` ADD CONSTRAINT `matches_home_registration_id_fkey` FOREIGN KEY (`home_registration_id`) REFERENCES `registrations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `matches` ADD CONSTRAINT `matches_away_registration_id_fkey` FOREIGN KEY (`away_registration_id`) REFERENCES `registrations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `matches` ADD CONSTRAINT `matches_home_source_match_id_fkey` FOREIGN KEY (`home_source_match_id`) REFERENCES `matches`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;

-- AddForeignKey
ALTER TABLE `matches` ADD CONSTRAINT `matches_away_source_match_id_fkey` FOREIGN KEY (`away_source_match_id`) REFERENCES `matches`(`id`) ON DELETE NO ACTION ON UPDATE NO ACTION;
