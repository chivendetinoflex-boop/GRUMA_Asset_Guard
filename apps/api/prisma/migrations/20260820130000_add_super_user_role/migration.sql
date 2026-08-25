ALTER TABLE `roles`
  MODIFY COLUMN `code` ENUM('SUPER_USER', 'SYSTEM_ADMINISTRATOR', 'REGIONAL_MANAGER', 'SUPERVISOR', 'CLERK', 'system_admin', 'ict_admin', 'finance_officer', 'dept_manager', 'employee', 'auditor') NOT NULL;
