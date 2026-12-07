-- This migration runs after the Northpers NPanel foundation creates domains.
CREATE TABLE IF NOT EXISTS dns_records (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  domain_id BIGINT UNSIGNED NOT NULL,
  cloudflare_record_id CHAR(32) NOT NULL,
  type VARCHAR(16) NOT NULL,
  name VARCHAR(253) NOT NULL,
  content TEXT NULL,
  ttl INT UNSIGNED NOT NULL DEFAULT 1,
  proxied TINYINT(1) NOT NULL DEFAULT 0,
  priority SMALLINT UNSIGNED NULL,
  record_data JSON NULL,
  sync_status ENUM('synchronized', 'missing_in_cloudflare') NOT NULL DEFAULT 'synchronized',
  cloudflare_modified_on DATETIME NULL,
  synced_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_dns_records_cloudflare_id (cloudflare_record_id),
  KEY idx_dns_records_domain_name (domain_id, name),
  KEY idx_dns_records_domain_type (domain_id, type),
  CONSTRAINT fk_dns_records_domain
    FOREIGN KEY (domain_id) REFERENCES domains(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
