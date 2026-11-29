import { describe, expect, it } from 'vitest';
import {
  generateOpaqueToken,
  generateRecoveryCode,
  hmacSha256,
  normalizeRecoveryCode,
  sha256,
} from './crypto.util.js';

describe('crypto.util', () => {
  it('generates formatted KND recovery codes and normalizes reliably', () => {
    const code = generateRecoveryCode();
    expect(code).toMatch(/^KND-[23456789A-HJ-NP-Z]{4}(?:-[23456789A-HJ-NP-Z]{4}){3}$/);

    const normalized = normalizeRecoveryCode(`  ${code.toLowerCase()} `);
    expect(normalized).toHaveLength(19); // KND + 16 chars
    expect(normalized.startsWith('KND')).toBe(true);
  });

  it('produces deterministic keyed HMAC digests and SHA-256 hashes', () => {
    const a = hmacSha256('secret-one', 'payload');
    const b = hmacSha256('secret-two', 'payload');
    expect(a).toHaveLength(64);
    expect(a).not.toBe(b);

    expect(sha256('hello')).toBe(sha256('hello'));
    expect(sha256('hello')).not.toBe(sha256('world'));
  });

  it('generates unique opaque tokens of requested byte length', () => {
    const t1 = generateOpaqueToken(16);
    const t2 = generateOpaqueToken(16);
    expect(t1).toHaveLength(32);
    expect(t1).not.toBe(t2);
  });
});
