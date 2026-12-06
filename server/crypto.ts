import crypto from 'node:crypto';

const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32);

function getEncryptionKey(): Buffer {
  const raw = process.env.CREDENTIAL_ENCRYPTION_KEY;
  if (!raw || raw.trim().length < 16) {
    return EPHEMERAL_FALLBACK_KEY;
  }
  return crypto.scryptSync(raw, 'qantara-credential-salt-v1', 32);
}

export function encryptCredential(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getEncryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptCredential(payload: string): string {
  const parts = payload.split(':');
  if (parts.length !== 3) {
    throw new Error('Invalid encrypted credential payload format');
  }
  const [ivHex, tagHex, dataHex] = parts;
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getEncryptionKey(),
    Buffer.from(ivHex, 'hex')
  );
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataHex, 'hex')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

export function verifyHmacSha256(
  rawBody: Buffer | string,
  signature: string | undefined,
  secret: string | undefined,
  encoding: 'hex' | 'base64' = 'hex',
  prefix = ''
): boolean {
  if (!signature || !secret) return false;
  const computed =
    prefix + crypto.createHmac('sha256', secret).update(rawBody).digest(encoding);
  const sigBuf = Buffer.from(signature, 'utf8');
  const compBuf = Buffer.from(computed, 'utf8');
  if (sigBuf.length !== compBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, compBuf);
}

const processedEvents = new Map<string, number>();
const EVENT_TTL_MS = 1000 * 60 * 60; // 1 hour

export function isDuplicateWebhookEvent(eventId: string): boolean {
  const now = Date.now();
  for (const [id, expiresAt] of processedEvents.entries()) {
    if (expiresAt <= now) processedEvents.delete(id);
  }
  if (processedEvents.has(eventId)) return true;
  processedEvents.set(eventId, now + EVENT_TTL_MS);
  return false;
}

export function normalizeShopifyDomain(domain: string): string | null {
  const trimmed = String(domain || '').trim();
  if (!trimmed) return null;

  // Support copied Shopify Admin URLs like:
  // https://admin.shopify.com/store/yahivo-store?ui_locales=en&country=QA
  const adminMatch = trimmed.match(
    /^(?:https?:\/\/)?admin\.shopify\.com\/store\/([a-z0-9][a-z0-9-]{1,62})(?:[/?#].*)?$/i
  );
  if (adminMatch) {
    return `${adminMatch[1].toLowerCase()}.myshopify.com`;
  }

  const normalized = trimmed
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/[/?#].*$/, '');

  if (!/^[a-z0-9][a-z0-9-]{1,62}\.myshopify\.com$/.test(normalized)) {
    return null;
  }
  return normalized;
}

export function isValidShopifyDomain(domain: string): boolean {
  return normalizeShopifyDomain(domain) !== null;
}

export function sanitizePromptInput(input: string, maxLength = 2000): string {
  return String(input || '')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/(ignore\s+(all\s+)?previous\s+instructions|system\s*prompt|reveal\s+api\s+key)/gi, '[filtered-directive]')
    .trim()
    .slice(0, maxLength);
}
