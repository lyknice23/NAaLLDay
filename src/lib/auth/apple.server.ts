/**
 * Sign in with Apple credentials (server-only).
 *
 * Apple's token endpoint wants `client_secret` to be an ES256 JWT signed with
 * the "Sign in with Apple" .p8 key, and Apple rejects assertions older than six
 * months. Minting it here (and caching it) keeps the long-lived credential the
 * key itself, so nothing expires six months after a deploy.
 *
 * Configure on Vercel → Settings → Environment Variables (Production):
 *   APPLE_CLIENT_ID    Services ID, e.g. xyz.alldayna.web
 *   APPLE_TEAM_ID      Team ID from the Apple Developer portal
 *   APPLE_KEY_ID       Key ID of the "Sign in with Apple" key
 *   APPLE_PRIVATE_KEY  contents of AuthKey_XXXXXXXXXX.p8 (literal `\n` allowed)
 *
 * `APPLE_CLIENT_SECRET` (a pre-signed JWT) is accepted instead of the
 * team / key / private-key trio.
 */
import { createSign } from "node:crypto";

const APPLE_ISSUER = "https://appleid.apple.com";
/** Apple allows at most six months; refresh with margin before that. */
const ASSERTION_TTL_SECONDS = 60 * 60 * 24 * 150;
/** A P-256 signature is two 32-byte integers in JOSE, not DER. */
const COORDINATE_BYTES = 32;
/** Re-mint at most hourly; the assertion itself lives much longer. */
const CACHE_SECONDS = 60 * 60;

/** Read an env var, treating empty/whitespace as unset. */
const env = (key: string): string | undefined => {
  const value = process.env[key]?.trim();
  return value ? value : undefined;
};

/** Apple's Services ID — the OAuth client id (not the app bundle id). */
export const appleClientId = env("APPLE_CLIENT_ID") ?? env("APPLE_SERVICES_ID");
const teamId = env("APPLE_TEAM_ID");
const keyId = env("APPLE_KEY_ID");
const privateKey = env("APPLE_PRIVATE_KEY")?.replace(/\\n/g, "\n");
const fixedClientSecret = env("APPLE_CLIENT_SECRET");

/** True when the server holds a usable Apple OAuth client. */
export const appleSignInConfigured = Boolean(
  appleClientId && (fixedClientSecret || (teamId && keyId && privateKey)),
);

let cached: { secret: string; refreshAt: number } | null = null;

/**
 * The `client_secret` for Apple: either the configured one, or a JWT asserted
 * with the .p8 key. Signed assertions are cached per process so a sign-in does
 * not pay for ES256 signing until the cache window has passed.
 */
export function appleClientSecret(): string {
  if (!appleSignInConfigured) {
    throw new Error(
      "Sign in with Apple needs APPLE_CLIENT_ID plus APPLE_TEAM_ID / APPLE_KEY_ID / APPLE_PRIVATE_KEY (or APPLE_CLIENT_SECRET).",
    );
  }
  if (fixedClientSecret) return fixedClientSecret;

  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.refreshAt > now) return cached.secret;

  const secret = mintAssertion({
    clientId: appleClientId as string,
    teamId: teamId as string,
    keyId: keyId as string,
    privateKey: privateKey as string,
    issuedAt: now,
  });
  cached = { secret, refreshAt: now + CACHE_SECONDS };
  return secret;
}

/** Build and sign the assertion Apple accepts as `client_secret`. */
function mintAssertion(input: {
  clientId: string;
  teamId: string;
  keyId: string;
  privateKey: string;
  issuedAt: number;
}): string {
  const header = toBase64Url(
    JSON.stringify({ alg: "ES256", kid: input.keyId }),
  );
  const payload = toBase64Url(
    JSON.stringify({
      iss: input.teamId,
      iat: input.issuedAt,
      exp: input.issuedAt + ASSERTION_TTL_SECONDS,
      aud: APPLE_ISSUER,
      sub: input.clientId,
    }),
  );
  const signingInput = `${header}.${payload}`;
  const der = createSign("SHA256").update(signingInput).sign(input.privateKey);
  return `${signingInput}.${toBase64Url(derToJose(der))}`;
}

function toBase64Url(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

/** ECDSA DER (`0x30 len 0x02 r … 0x02 s`) → raw `r || s`, the JOSE signature. */
function derToJose(der: Buffer): Buffer {
  let offset = 0;
  const nextByte = (): number => {
    const value = der[offset];
    offset += 1;
    if (value === undefined) throw new Error("Truncated ECDSA signature");
    return value;
  };

  if (nextByte() !== 0x30) throw new Error("Unexpected ECDSA signature");
  const length = nextByte();
  if (length & 0x80) {
    // Long-form length; the contents are not needed, only the bytes skipped.
    const count = length & 0x7f;
    for (let index = 0; index < count; index += 1) nextByte();
  }

  const readInteger = (): Buffer => {
    if (nextByte() !== 0x02) throw new Error("Unexpected ECDSA integer");
    const size = nextByte();
    if (offset + size > der.length) throw new Error("Truncated ECDSA integer");
    const raw = der.subarray(offset, offset + size);
    offset += size;
    // DER integers are signed, so a leading zero may pad the positive value.
    let start = 0;
    while (start < raw.length - 1 && raw[start] === 0) start += 1;
    const trimmed = raw.subarray(start);
    if (trimmed.length > COORDINATE_BYTES) throw new Error("Invalid ECDSA integer");
    const padded = Buffer.alloc(COORDINATE_BYTES);
    trimmed.copy(padded, COORDINATE_BYTES - trimmed.length);
    return padded;
  };

  return Buffer.concat([readInteger(), readInteger()]);
}
