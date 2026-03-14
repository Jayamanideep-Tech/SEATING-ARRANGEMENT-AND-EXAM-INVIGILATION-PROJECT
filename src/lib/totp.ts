import CryptoJS from "crypto-js";

export const OTP_ISSUER = "Sun Nexus Solutions";
const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

export type TotpConfig = {
  digits?: number;
  period?: number;
};

function bytesToWordArray(bytes: Uint8Array): CryptoJS.lib.WordArray {
  const words: number[] = [];
  for (let i = 0; i < bytes.length; i += 1) {
    words[i >>> 2] = (words[i >>> 2] || 0) | (bytes[i] << (24 - (i % 4) * 8));
  }
  return CryptoJS.lib.WordArray.create(words, bytes.length);
}

function decodeBase32(secret: string): Uint8Array {
  const cleanSecret = secret.toUpperCase().replace(/=+$/, "").replace(/\s+/g, "");
  const output: number[] = [];
  let buffer = 0;
  let bitsLeft = 0;

  for (const char of cleanSecret) {
    const value = BASE32_ALPHABET.indexOf(char);
    if (value === -1) {
      throw new Error("Invalid base32 secret");
    }

    buffer = (buffer << 5) | value;
    bitsLeft += 5;

    if (bitsLeft >= 8) {
      output.push((buffer >>> (bitsLeft - 8)) & 0xff);
      bitsLeft -= 8;
    }
  }

  return new Uint8Array(output);
}

function hotp(secret: string, counter: number, digits = 6): string {
  const secretBytes = decodeBase32(secret);
  const counterBytes = new Uint8Array(8);
  let tempCounter = counter;

  for (let i = 7; i >= 0; i -= 1) {
    counterBytes[i] = tempCounter & 0xff;
    tempCounter = Math.floor(tempCounter / 256);
  }

  const hmac = CryptoJS.HmacSHA1(bytesToWordArray(counterBytes), bytesToWordArray(secretBytes));
  const hmacHex = hmac.toString(CryptoJS.enc.Hex);
  const hmacBytes = new Uint8Array(hmacHex.match(/.{1,2}/g)!.map((hex) => parseInt(hex, 16)));

  const offset = hmacBytes[hmacBytes.length - 1] & 0x0f;
  const code =
    ((hmacBytes[offset] & 0x7f) << 24) |
    ((hmacBytes[offset + 1] & 0xff) << 16) |
    ((hmacBytes[offset + 2] & 0xff) << 8) |
    (hmacBytes[offset + 3] & 0xff);

  return (code % 10 ** digits).toString().padStart(digits, "0");
}

export function generateSecret(length = 20): string {
  const random = new Uint8Array(length);
  crypto.getRandomValues(random);
  let output = "";
  let buffer = 0;
  let bitsLeft = 0;

  for (const byte of random) {
    buffer = (buffer << 8) | byte;
    bitsLeft += 8;

    while (bitsLeft >= 5) {
      output += BASE32_ALPHABET[(buffer >>> (bitsLeft - 5)) & 0x1f];
      bitsLeft -= 5;
    }
  }

  if (bitsLeft > 0) {
    output += BASE32_ALPHABET[(buffer << (5 - bitsLeft)) & 0x1f];
  }

  return output;
}

export function verifyTotpCode(secret: string, token: string, config: TotpConfig = {}): boolean {
  const digits = config.digits ?? 6;
  const period = config.period ?? 30;

  if (!/^\d+$/.test(token) || token.length !== digits) {
    return false;
  }

  const currentCounter = Math.floor(Date.now() / 1000 / period);
  for (let offset = -1; offset <= 1; offset += 1) {
    if (hotp(secret, currentCounter + offset, digits) === token) {
      return true;
    }
  }

  return false;
}

export function createOtpAuthUrl(label: string, secret: string, issuer = OTP_ISSUER): string {
  const account = encodeURIComponent(`${issuer}:${label}`);
  const encodedIssuer = encodeURIComponent(issuer);
  return `otpauth://totp/${account}?secret=${secret}&issuer=${encodedIssuer}&algorithm=SHA1&digits=6&period=30`;
}
