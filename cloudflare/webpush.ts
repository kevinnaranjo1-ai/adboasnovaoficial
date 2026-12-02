/**
 * Web Push (VAPID + aes128gcm) implementado só com WebCrypto,
 * para rodar no Cloudflare Pages Functions / Workers (sem Node.js).
 *
 * Padrões: RFC 8291 (criptografia da mensagem), RFC 8188 (aes128gcm), RFC 8292 (VAPID).
 */

export interface PushSubscriptionJSON {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

export interface VapidConfig {
  publicKey: string;  // base64url, 65 bytes (ponto P-256 não comprimido)
  privateKey: string; // base64url, 32 bytes
  subject: string;    // "mailto:..." ou URL
}

export interface SendOptions {
  ttl?: number;
  urgency?: 'very-low' | 'low' | 'normal' | 'high';
  topic?: string;
}

export class PushError extends Error {
  constructor(message: string, public statusCode: number, public body?: string) {
    super(message);
  }
}

const enc = new TextEncoder();

// ---------- base64 helpers (aceita base64 normal e base64url) ----------

export function b64ToBytes(input: string): Uint8Array {
  const b64 = input.replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, '');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function bytesToB64Url(bytes: Uint8Array | ArrayBuffer): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let bin = '';
  for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function concat(...parts: Uint8Array[]): Uint8Array {
  const len = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(len);
  let off = 0;
  for (const p of parts) {
    out.set(p, off);
    off += p.length;
  }
  return out;
}

// ---------- VAPID (JWT ES256) ----------

const vapidKeyCache = new Map<string, CryptoKey>();

async function importVapidPrivateKey(vapid: VapidConfig): Promise<CryptoKey> {
  const cacheKey = vapid.publicKey + vapid.privateKey;
  const cached = vapidKeyCache.get(cacheKey);
  if (cached) return cached;

  const pub = b64ToBytes(vapid.publicKey);
  if (pub.length !== 65 || pub[0] !== 0x04) throw new Error('VAPID public key inválida');
  const jwk: JsonWebKey = {
    kty: 'EC',
    crv: 'P-256',
    x: bytesToB64Url(pub.slice(1, 33)),
    y: bytesToB64Url(pub.slice(33, 65)),
    d: bytesToB64Url(b64ToBytes(vapid.privateKey)),
    ext: true
  };
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  vapidKeyCache.set(cacheKey, key);
  return key;
}

export async function createVapidJwt(audience: string, vapid: VapidConfig, expSeconds = 12 * 60 * 60): Promise<string> {
  const header = bytesToB64Url(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = bytesToB64Url(enc.encode(JSON.stringify({
    aud: audience,
    exp: Math.floor(Date.now() / 1000) + expSeconds,
    sub: vapid.subject
  })));
  const unsigned = `${header}.${claims}`;
  const key = await importVapidPrivateKey(vapid);
  // WebCrypto devolve a assinatura no formato r||s (64 bytes), que é o formato JWS.
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(unsigned));
  return `${unsigned}.${bytesToB64Url(sig)}`;
}

// ---------- Criptografia do payload (RFC 8291, aes128gcm) ----------

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, lengthBytes: number): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt, info }, key, lengthBytes * 8);
  return new Uint8Array(bits);
}

export async function encryptPayload(
  sub: PushSubscriptionJSON,
  plaintext: Uint8Array,
  // parâmetros opcionais apenas para testes determinísticos
  testing?: { salt?: Uint8Array; serverKeys?: CryptoKeyPair }
): Promise<Uint8Array> {
  const uaPublic = b64ToBytes(sub.keys.p256dh);
  const authSecret = b64ToBytes(sub.keys.auth);
  if (uaPublic.length !== 65) throw new Error('p256dh inválido');
  if (authSecret.length !== 16) throw new Error('auth inválido');

  const serverKeys = testing?.serverKeys ?? (await crypto.subtle.generateKey(
    { name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']
  ) as CryptoKeyPair);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', serverKeys.publicKey) as ArrayBuffer);

  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits(
    { name: 'ECDH', public: uaKey } as any, serverKeys.privateKey, 256
  ));

  // IKM = HKDF(auth_secret, ecdh_secret, "WebPush: info\0" || ua_public || as_public, 32)
  const keyInfo = concat(enc.encode('WebPush: info\0'), uaPublic, asPublic);
  const ikm = await hkdf(authSecret, shared, keyInfo, 32);

  const salt = testing?.salt ?? crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);

  // Registro único: plaintext || 0x02 (delimitador do último registro)
  const padded = concat(plaintext, new Uint8Array([0x02]));
  const aesKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ciphertext = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aesKey, padded));

  // Cabeçalho: salt(16) || rs(4, big-endian) || idlen(1) || keyid(as_public)
  const rs = 4096;
  const header = new Uint8Array(16 + 4 + 1 + asPublic.length);
  header.set(salt, 0);
  new DataView(header.buffer).setUint32(16, rs, false);
  header[20] = asPublic.length;
  header.set(asPublic, 21);

  return concat(header, ciphertext);
}

// ---------- Envio ----------

export async function sendWebPush(
  sub: PushSubscriptionJSON,
  payload: string,
  vapid: VapidConfig,
  options: SendOptions = {}
): Promise<Response> {
  const endpoint = new URL(sub.endpoint);
  const audience = `${endpoint.protocol}//${endpoint.host}`;
  const jwt = await createVapidJwt(audience, vapid);
  const body = await encryptPayload(sub, enc.encode(payload));

  const headers: Record<string, string> = {
    'Authorization': `vapid t=${jwt}, k=${vapid.publicKey}`,
    'Content-Encoding': 'aes128gcm',
    'Content-Type': 'application/octet-stream',
    'TTL': String(options.ttl ?? 86400),
    'Urgency': options.urgency ?? 'high'
  };
  if (options.topic) headers['Topic'] = options.topic;

  const res = await fetch(sub.endpoint, { method: 'POST', headers, body });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new PushError(`Push service respondeu ${res.status}`, res.status, text);
  }
  return res;
}
