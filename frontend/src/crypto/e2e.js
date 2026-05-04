/**
 * Nexum E2E Encryption Module
 * Uses Web Crypto API: ECDH key exchange + AES-GCM symmetric encryption
 */

const ECDH_PARAMS = { name: 'ECDH', namedCurve: 'P-256' };
const AES_PARAMS = { name: 'AES-GCM', length: 256 };

// ── Key Generation ──────────────────────────────────────────────
export async function generateKeyPair() {
  const keyPair = await crypto.subtle.generateKey(ECDH_PARAMS, true, ['deriveKey', 'deriveBits']);
  const publicKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const privateKeyJwk = await crypto.subtle.exportKey('jwk', keyPair.privateKey);
  return {
    publicKey: keyPair.publicKey,
    privateKey: keyPair.privateKey,
    publicKeyJwk,
    privateKeyJwk,
  };
}

// ── Key Storage ─────────────────────────────────────────────────
export function storePrivateKey(jwk) {
  localStorage.setItem('nexum_privkey', JSON.stringify(jwk));
}

export async function loadPrivateKey() {
  const raw = localStorage.getItem('nexum_privkey');
  if (!raw) return null;
  const jwk = JSON.parse(raw);
  return crypto.subtle.importKey('jwk', jwk, ECDH_PARAMS, false, ['deriveKey', 'deriveBits']);
}

export async function importPublicKey(jwk) {
  return crypto.subtle.importKey('jwk', typeof jwk === 'string' ? JSON.parse(jwk) : jwk, ECDH_PARAMS, false, []);
}

// ── Shared Secret Derivation ─────────────────────────────────────
export async function deriveSharedKey(privateKey, recipientPublicKey) {
  return crypto.subtle.deriveKey(
    { name: 'ECDH', public: recipientPublicKey },
    privateKey,
    AES_PARAMS,
    false,
    ['encrypt', 'decrypt']
  );
}

// ── Encryption ───────────────────────────────────────────────────
export async function encryptMessage(plaintext, sharedKey) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(plaintext);
  const ciphertext = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, sharedKey, encoded);
  return {
    encryptedContent: bufToBase64(ciphertext),
    iv: bufToBase64(iv),
  };
}

// ── Decryption ───────────────────────────────────────────────────
export async function decryptMessage(encryptedContent, iv, sharedKey) {
  try {
    const cipherBuf = base64ToBuf(encryptedContent);
    const ivBuf = base64ToBuf(iv);
    const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: ivBuf }, sharedKey, cipherBuf);
    return new TextDecoder().decode(decrypted);
  } catch {
    return '[Encrypted message]';
  }
}

// ── Utilities ────────────────────────────────────────────────────
function bufToBase64(buffer) {
  return btoa(String.fromCharCode(...new Uint8Array(buffer instanceof ArrayBuffer ? buffer : buffer.buffer)));
}

function base64ToBuf(b64) {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export async function publicKeyToString(jwk) {
  return JSON.stringify(jwk);
}

// ── Key Fingerprint (for out-of-band verification) ───────────────
export async function generateKeyFingerprint(jwkStr) {
  if (!jwkStr) return '0000 0000 0000 0000';
  const encoder = new TextEncoder();
  const data = encoder.encode(jwkStr);
  const hash = await crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hash));
  const hex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  return hex.substring(0, 16).replace(/(.{4})/g, '$1 ').trim().toUpperCase();
}
