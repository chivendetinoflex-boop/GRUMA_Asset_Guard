ALTER TABLE `locations`
  ADD COLUMN `area_id` VARCHAR(191) NULL,
  ADD INDEX `locations_area_id_idx`(`area_id`),
  ADD CONSTRAINT `locations_area_id_fkey` FOREIGN KEY (`area_id`) REFERENCES `areas`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `asset_assignments`
  ADD COLUMN `returned_by_id` VARCHAR(191) NULL,
  ADD CONSTRAINT `asset_assignments_returned_by_id_fkey` FOREIGN KEY (`returned_by_id`) REFERENCES `employees`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;
