ALTER TABLE `employees`
  ADD COLUMN `location_id` VARCHAR(191) NULL,
  ADD INDEX `employees_location_id_idx` (`location_id`),
  ADD CONSTRAINT `employees_location_id_fkey`
    FOREIGN KEY (`location_id`) REFERENCES `locations`(`id`)
    ON DELETE SET NULL ON UPDATE CASCADE;
