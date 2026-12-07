CREATE TABLE IF NOT EXISTS domains (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  domain VARCHAR(253) NOT NULL,
  description TEXT NULL,
  hosting_type ENUM('existing_server', 'cloudflare_tunnel', 'external_hosting', 'custom') NOT NULL DEFAULT 'existing_server',
  cloudflare_zone_id CHAR(32) NULL,
  dns_status ENUM('unknown', 'pending', 'active', 'error') NOT NULL DEFAULT 'unknown',
  tunnel_status ENUM('unknown', 'pending', 'connected', 'error') NOT NULL DEFAULT 'unknown',
  ssl_mode ENUM('cloudflare', 'letsencrypt', 'none', 'custom') NOT NULL DEFAULT 'cloudflare',
  ssl_status ENUM('unknown', 'pending', 'active', 'expired', 'invalid', 'not_configured') NOT NULL DEFAULT 'unknown',
  status ENUM('pending', 'active', 'suspended', 'error') NOT NULL DEFAULT 'pending',
  application_port SMALLINT UNSIGNED NULL,
  target_service VARCHAR(255) NULL,
  legacy_domain_id BIGINT UNSIGNED NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_domains_domain (domain),
  UNIQUE KEY uq_domains_legacy_domain_id (legacy_domain_id),
  KEY idx_domains_status (status),
  KEY idx_domains_cloudflare_zone (cloudflare_zone_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS domain_activity_logs (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  domain_id BIGINT UNSIGNED NULL,
  admin_id BIGINT UNSIGNED NULL,
  admin_username VARCHAR(191) NOT NULL DEFAULT '',
  action VARCHAR(64) NOT NULL,
  previous_value LONGTEXT NULL,
  new_value LONGTEXT NULL,
  execution_status ENUM('success', 'failed') NOT NULL,
  error_message TEXT NULL,
  ip_address VARCHAR(45) NOT NULL DEFAULT '',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_domain_activity_domain_created (domain_id, created_at),
  KEY idx_domain_activity_created (created_at),
  CONSTRAINT fk_domain_activity_domain
    FOREIGN KEY (domain_id) REFERENCES domains(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
