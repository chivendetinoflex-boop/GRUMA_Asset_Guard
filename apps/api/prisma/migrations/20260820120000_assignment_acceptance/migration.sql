ALTER TABLE `asset_assignments`
  ADD COLUMN `acceptance_status` ENUM('PENDING_ACCEPTANCE', 'ACCEPTED', 'DECLINED') NOT NULL DEFAULT 'ACCEPTED',
  ADD COLUMN `accepted_at` DATETIME(3) NULL,
  ADD COLUMN `accepted_by_id` VARCHAR(191) NULL,
  ADD CONSTRAINT `asset_assignments_accepted_by_id_fkey` FOREIGN KEY (`accepted_by_id`) REFERENCES `employees`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
  ADD INDEX `asset_assignments_acceptance_status_idx`(`acceptance_status`);
