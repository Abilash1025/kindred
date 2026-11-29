import crypto from 'node:crypto';

const RECOVERY_ALPHABET = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';

export function generateOpaqueToken(byteLength = 32): string {
  return crypto.randomBytes(byteLength).toString('hex');
}

export function hmacSha256(secret: string, value: string): string {
  return crypto.createHmac('sha256', secret).update(value).digest('hex');
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function generateRecoveryCode(): string {
  const groups: string[] = [];
  for (let g = 0; g < 4; g += 1) {
    let segment = '';
    for (let i = 0; i < 4; i += 1) {
      const idx = crypto.randomInt(0, RECOVERY_ALPHABET.length);
      segment += RECOVERY_ALPHABET[idx];
    }
    groups.push(segment);
  }
  return `KND-${groups.join('-')}`;
}

export function normalizeRecoveryCode(rawCode: string): string {
  return rawCode
    .trim()
    .toUpperCase()
    .replaceAll(/[^A-Z0-9]/g, '');
}
