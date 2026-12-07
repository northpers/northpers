CREATE TABLE IF NOT EXISTS subdomains (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  domain_id BIGINT UNSIGNED NOT NULL,
  dns_record_id BIGINT UNSIGNED NULL,
  hostname VARCHAR(253) NOT NULL,
  application_port SMALLINT UNSIGNED NULL,
  target_service VARCHAR(255) NULL,
  ssl_mode ENUM('cloudflare', 'letsencrypt', 'none', 'custom') NOT NULL DEFAULT 'cloudflare',
  status ENUM('pending', 'active', 'suspended', 'error') NOT NULL DEFAULT 'pending',
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_subdomains_hostname (hostname),
  UNIQUE KEY uq_subdomains_dns_record (dns_record_id),
  KEY idx_subdomains_domain_status (domain_id, status),
  CONSTRAINT fk_subdomains_domain
    FOREIGN KEY (domain_id) REFERENCES domains(id) ON DELETE CASCADE,
  CONSTRAINT fk_subdomains_dns_record
    FOREIGN KEY (dns_record_id) REFERENCES dns_records(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
