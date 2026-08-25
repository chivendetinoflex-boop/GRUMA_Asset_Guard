ALTER TABLE `vendors`
	ADD COLUMN `code` VARCHAR(191) NULL,
	ADD COLUMN `city` VARCHAR(191) NULL,
	ADD COLUMN `country` VARCHAR(191) NULL DEFAULT 'Zimbabwe',
	ADD COLUMN `website` VARCHAR(191) NULL,
	ADD COLUMN `tax_vat_number` VARCHAR(191) NULL,
	ADD COLUMN `is_active` BOOLEAN NOT NULL DEFAULT true;

CREATE UNIQUE INDEX `vendors_code_key` ON `vendors`(`code`);

CREATE TABLE `brands` (
	`id` VARCHAR(191) NOT NULL,
	`name` VARCHAR(191) NOT NULL,
	`code` VARCHAR(191) NULL,
	`description` VARCHAR(191) NULL,
	`is_active` BOOLEAN NOT NULL DEFAULT true,
	`created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` DATETIME(3) NOT NULL,
	`deleted_at` DATETIME(3) NULL,
	UNIQUE INDEX `brands_name_key`(`name`),
	UNIQUE INDEX `brands_code_key`(`code`),
	PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `assets` ADD COLUMN `brand_id` VARCHAR(191) NULL;
CREATE INDEX `assets_brand_id_idx` ON `assets`(`brand_id`);
ALTER TABLE `assets` ADD CONSTRAINT `assets_brand_id_fkey` FOREIGN KEY (`brand_id`) REFERENCES `brands`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE `request_number_sequences` (
	`id` VARCHAR(191) NOT NULL,
	`request_type` ENUM('REPAIR', 'ASSET_REQUISITION') NOT NULL,
	`year` INTEGER NOT NULL,
	`next_value` INTEGER NOT NULL DEFAULT 1,
	`updated_at` DATETIME(3) NOT NULL,
	UNIQUE INDEX `request_number_sequences_request_type_year_key`(`request_type`, `year`),
	PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `asset_requests` (
	`id` VARCHAR(191) NOT NULL,
	`request_number` VARCHAR(191) NOT NULL,
	`type` ENUM('REPAIR', 'ASSET_REQUISITION') NOT NULL,
	`status` ENUM('SUBMITTED', 'UNDER_ADMIN_REVIEW', 'RETURNED_TO_ORIGINATOR', 'ADMIN_APPROVED', 'ADMIN_REJECTED', 'PENDING_FINAL_APPROVAL', 'RETURNED_TO_ADMIN', 'APPROVED', 'REJECTED', 'COMPLETED') NOT NULL DEFAULT 'SUBMITTED',
	`priority` ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT') NOT NULL DEFAULT 'MEDIUM',
	`originator_id` VARCHAR(191) NOT NULL,
	`department_id` VARCHAR(191) NULL,
	`location_id` VARCHAR(191) NULL,
	`asset_id` VARCHAR(191) NULL,
	`asset_tag` VARCHAR(191) NULL,
	`asset_category_id` VARCHAR(191) NULL,
	`supplier_id` VARCHAR(191) NULL,
	`brand_id` VARCHAR(191) NULL,
	`requested_asset` VARCHAR(191) NULL,
	`quantity` INTEGER NOT NULL DEFAULT 1,
	`problem_description` VARCHAR(191) NULL,
	`reason` VARCHAR(191) NULL,
	`business_justification` VARCHAR(191) NULL,
	`estimated_cost` DECIMAL(65,30) NULL,
	`comments` VARCHAR(191) NULL,
	`submitted_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	`updated_at` DATETIME(3) NOT NULL,
	`reviewer_id` VARCHAR(191) NULL,
	UNIQUE INDEX `asset_requests_request_number_key`(`request_number`),
	INDEX `asset_requests_originator_id_status_idx`(`originator_id`, `status`),
	INDEX `asset_requests_status_type_idx`(`status`, `type`),
	INDEX `asset_requests_department_id_idx`(`department_id`),
	PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE TABLE `request_history` (
	`id` VARCHAR(191) NOT NULL,
	`request_id` VARCHAR(191) NOT NULL,
	`user_id` VARCHAR(191) NOT NULL,
	`role` VARCHAR(191) NOT NULL,
	`action` VARCHAR(191) NOT NULL,
	`previous_status` ENUM('SUBMITTED', 'UNDER_ADMIN_REVIEW', 'RETURNED_TO_ORIGINATOR', 'ADMIN_APPROVED', 'ADMIN_REJECTED', 'PENDING_FINAL_APPROVAL', 'RETURNED_TO_ADMIN', 'APPROVED', 'REJECTED', 'COMPLETED') NULL,
	`new_status` ENUM('SUBMITTED', 'UNDER_ADMIN_REVIEW', 'RETURNED_TO_ORIGINATOR', 'ADMIN_APPROVED', 'ADMIN_REJECTED', 'PENDING_FINAL_APPROVAL', 'RETURNED_TO_ADMIN', 'APPROVED', 'REJECTED', 'COMPLETED') NULL,
	`comment` VARCHAR(191) NULL,
	`created_at` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
	INDEX `request_history_request_id_created_at_idx`(`request_id`, `created_at`),
	PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

ALTER TABLE `asset_requests`
	ADD CONSTRAINT `asset_requests_originator_id_fkey` FOREIGN KEY (`originator_id`) REFERENCES `employees`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
	ADD CONSTRAINT `asset_requests_reviewer_id_fkey` FOREIGN KEY (`reviewer_id`) REFERENCES `employees`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
	ADD CONSTRAINT `asset_requests_department_id_fkey` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
	ADD CONSTRAINT `asset_requests_location_id_fkey` FOREIGN KEY (`location_id`) REFERENCES `locations`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
	ADD CONSTRAINT `asset_requests_asset_id_fkey` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
	ADD CONSTRAINT `asset_requests_asset_category_id_fkey` FOREIGN KEY (`asset_category_id`) REFERENCES `asset_categories`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
	ADD CONSTRAINT `asset_requests_supplier_id_fkey` FOREIGN KEY (`supplier_id`) REFERENCES `vendors`(`id`) ON DELETE SET NULL ON UPDATE CASCADE,
	ADD CONSTRAINT `asset_requests_brand_id_fkey` FOREIGN KEY (`brand_id`) REFERENCES `brands`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE `request_history`
	ADD CONSTRAINT `request_history_request_id_fkey` FOREIGN KEY (`request_id`) REFERENCES `asset_requests`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE,
	ADD CONSTRAINT `request_history_user_id_fkey` FOREIGN KEY (`user_id`) REFERENCES `employees`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
