import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

if (typeof window !== "undefined") {
  throw new Error("tokenCrypto must only be imported on the server.");
}

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH_BYTES = 12;
const AUTH_TAG_LENGTH_BYTES = 16;
const HEX_KEY_REGEX = /^[0-9a-fA-F]{64}$/;

/**
 * Validates and decodes the 32-byte AES-256-GCM key from `CLOUD_TOKEN_ENCRYPTION_KEY`.
 */
function getEncryptionKey(): Buffer {
  const rawKey = process.env.CLOUD_TOKEN_ENCRYPTION_KEY?.trim();
  if (!rawKey) {
    throw new Error(
      "CLOUD_TOKEN_ENCRYPTION_KEY is not configured. Expected a 64-character hex string."
    );
  }
  if (!HEX_KEY_REGEX.test(rawKey)) {
    throw new Error(
      "CLOUD_TOKEN_ENCRYPTION_KEY must be a valid 64-character hexadecimal string (32 bytes)."
    );
  }
  return Buffer.from(rawKey, "hex");
}

/**
 * Encrypts a plaintext secret using AES-256-GCM with a random 12-byte IV.
 * Output format: `base64url(iv).base64url(authTag).base64url(ciphertext)`.
 */
export function encryptSecret(plaintext: string): string {
  const key = getEncryptionKey();
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });

  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return `${iv.toString("base64url")}.${authTag.toString("base64url")}.${ciphertext.toString("base64url")}`;
}

/**
 * Decrypts a payload produced by `encryptSecret` and verifies its GCM authentication tag.
 */
export function decryptSecret(payload: string): string {
  const key = getEncryptionKey();
  const parts = payload.split(".");
  if (parts.length !== 3) {
    throw new Error("Invalid encrypted secret payload format.");
  }

  const [ivB64, tagB64, ciphertextB64] = parts;
  const iv = Buffer.from(ivB64, "base64url");
  const authTag = Buffer.from(tagB64, "base64url");
  const ciphertext = Buffer.from(ciphertextB64, "base64url");

  if (iv.length !== IV_LENGTH_BYTES) {
    throw new Error("Invalid IV length in encrypted secret payload.");
  }
  if (authTag.length !== AUTH_TAG_LENGTH_BYTES) {
    throw new Error("Invalid authentication tag length in encrypted secret payload.");
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv, {
    authTagLength: AUTH_TAG_LENGTH_BYTES,
  });
  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return plaintext.toString("utf8");
}
