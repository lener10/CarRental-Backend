-- À exécuter une seule fois avant déploiement lorsque synchronize est désactivé.
ALTER TABLE payments
  ADD COLUMN entry_type ENUM('PAYMENT', 'REFUND') NOT NULL DEFAULT 'PAYMENT',
  ADD COLUMN idempotency_key CHAR(36) NULL,
  ADD COLUMN reversal_of_id BIGINT UNSIGNED NULL,
  ADD UNIQUE KEY UQ_payments_idempotency_key (idempotency_key),
  ADD INDEX IDX_payments_reversal_of_id (reversal_of_id),
  ADD CONSTRAINT FK_payments_reversal_of FOREIGN KEY (reversal_of_id) REFERENCES payments(id) ON DELETE RESTRICT;
