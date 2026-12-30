-- ============================================================================
-- MACLIEVER Corporate CMS & Secure Admin Database Schema
-- Compatible with MySQL 5.7+ / MySQL 8.0+ / MariaDB 10.4+ (phpMyAdmin ready)
-- Engine: InnoDB | Charset: utf8mb4_unicode_ci
-- ============================================================================

CREATE DATABASE IF NOT EXISTS `macliever_cms`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `macliever_cms`;

-- 1. Hardened Admin Users (Argon2id/bcrypt + optional AES-256-GCM TOTP 2FA + RBAC Roles)
CREATE TABLE IF NOT EXISTS `admin_users` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `username` VARCHAR(64) NOT NULL,
  `display_name` VARCHAR(120) NULL,
  `email` VARCHAR(191) NOT NULL,
  `role` VARCHAR(32) NOT NULL DEFAULT 'super_admin',
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `password_hash` VARCHAR(255) NOT NULL,
  `totp_secret_enc` TEXT NULL,
  `totp_iv` VARCHAR(64) NULL,
  `totp_tag` VARCHAR(64) NULL,
  `totp_enabled` TINYINT(1) NOT NULL DEFAULT 0,
  `last_totp_slice` BIGINT UNSIGNED NULL,
  `failed_attempts` INT UNSIGNED NOT NULL DEFAULT 0,
  `locked_until` DATETIME NULL,
  `last_login_at` DATETIME NULL,
  `last_login_ip` VARCHAR(45) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_admin_username` (`username`),
  UNIQUE KEY `uniq_admin_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Section-Keyed Live Website Content Store
CREATE TABLE IF NOT EXISTS `site_content` (
  `section_key` VARCHAR(64) NOT NULL,
  `payload_json` LONGTEXT NOT NULL,
  `updated_by` VARCHAR(64) NULL,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`section_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Automatic Content Revision History (1-Click Rollback & Change Summaries)
CREATE TABLE IF NOT EXISTS `content_revisions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `section_key` VARCHAR(64) NOT NULL,
  `payload_json` LONGTEXT NOT NULL,
  `change_summary` VARCHAR(255) NULL,
  `saved_by` VARCHAR(64) NULL,
  `saved_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_rev_section_time` (`section_key`, `saved_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Encrypted Uploaded Media & Document Assets (AES-256-GCM Vault Metadata)
CREATE TABLE IF NOT EXISTS `media_assets` (
  `id` CHAR(32) NOT NULL,
  `slot_key` VARCHAR(100) NULL,
  `folder` VARCHAR(64) NOT NULL DEFAULT 'General',
  `original_name` VARCHAR(191) NOT NULL,
  `mime_type` VARCHAR(80) NOT NULL,
  `file_size` INT UNSIGNED NOT NULL,
  `width` INT UNSIGNED NULL,
  `height` INT UNSIGNED NULL,
  `sha256` CHAR(64) NOT NULL,
  `storage_file` VARCHAR(120) NOT NULL,
  `enc_iv` VARCHAR(64) NOT NULL,
  `enc_tag` VARCHAR(64) NOT NULL,
  `uploaded_by` VARCHAR(64) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_media_slot` (`slot_key`),
  KEY `idx_media_folder` (`folder`),
  KEY `idx_media_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Encrypted Contact Enquiries, Community Joins & Dispatch Subscribers
CREATE TABLE IF NOT EXISTS `submissions` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `kind` ENUM('contact', 'newsletter', 'community') NOT NULL,
  `ref_code` VARCHAR(32) NULL,
  `payload_enc` LONGTEXT NOT NULL,
  `enc_iv` VARCHAR(64) NOT NULL,
  `enc_tag` VARCHAR(64) NOT NULL,
  `ip_hash` CHAR(64) NOT NULL,
  `dedupe_hash` CHAR(64) NULL,
  `is_read` TINYINT(1) NOT NULL DEFAULT 0,
  `is_archived` TINYINT(1) NOT NULL DEFAULT 0,
  `status` ENUM('new', 'reviewed', 'in_progress', 'completed', 'rejected') NOT NULL DEFAULT 'new',
  `assigned_to` VARCHAR(64) NULL,
  `internal_notes` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_sub_dedupe` (`dedupe_hash`),
  KEY `idx_sub_kind_time` (`kind`, `created_at`),
  KEY `idx_sub_ip_time` (`ip_hash`, `created_at`),
  KEY `idx_sub_status_arch` (`is_archived`, `status`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Brute-Force IP Rate Limiting Table
CREATE TABLE IF NOT EXISTS `login_rate_limits` (
  `ip_hash` CHAR(64) NOT NULL,
  `attempts` INT UNSIGNED NOT NULL DEFAULT 0,
  `first_attempt_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `locked_until` DATETIME NULL,
  PRIMARY KEY (`ip_hash`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Security Audit Trail
CREATE TABLE IF NOT EXISTS `security_logs` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `event_type` VARCHAR(64) NOT NULL,
  `actor` VARCHAR(64) NULL,
  `ip_address` VARCHAR(45) NULL,
  `user_agent` VARCHAR(255) NULL,
  `details` VARCHAR(500) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_logs_time` (`created_at`),
  KEY `idx_logs_event` (`event_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. First-Party Privacy-Respecting Website Analytics Events (Real Traffic Data Only)
CREATE TABLE IF NOT EXISTS `analytics_events` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `visitor_hash` CHAR(64) NOT NULL,
  `session_id` CHAR(32) NOT NULL,
  `route` VARCHAR(160) NOT NULL,
  `referrer_host` VARCHAR(120) NOT NULL DEFAULT 'Direct',
  `device_type` ENUM('desktop', 'tablet', 'mobile') NOT NULL DEFAULT 'desktop',
  `country_code` VARCHAR(16) NOT NULL DEFAULT 'Unknown',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_an_time` (`created_at`),
  KEY `idx_an_route_time` (`route`, `created_at`),
  KEY `idx_an_visitor_time` (`visitor_hash`, `created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
