-- Verificação em duas etapas (TOTP): secret cifrado com AES-256-GCM e flag de ativação.
ALTER TABLE usuarios ADD COLUMN totp_secret_encrypted VARCHAR(255);
ALTER TABLE usuarios ADD COLUMN totp_enabled BOOLEAN NOT NULL DEFAULT FALSE;
