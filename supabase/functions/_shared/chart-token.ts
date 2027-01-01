// Signed download links for selection charts (used by the contact and chart functions).
const enc = new TextEncoder();

function b64url(bytes: Uint8Array) {
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function hmacKey() {
  return crypto.subtle.importKey(
    'raw',
    enc.encode(Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
}

async function sign(reading: string, exp: number) {
  const sig = await crypto.subtle.sign('HMAC', await hmacKey(), enc.encode(`${reading}.${exp}`));
  return b64url(new Uint8Array(sig));
}

/** Public URL that downloads the selection chart for a reading (valid for `days`). */
export async function chartLink(reading: number | string, days = 30) {
  const id = String(reading);
  const exp = Math.floor(Date.now() / 1000) + days * 86400;
  const sig = await sign(id, exp);
  const base = (Deno.env.get('SUPABASE_URL') ?? '').replace(/\/$/, '');
  return `${base}/functions/v1/chart?id=${encodeURIComponent(id)}&e=${exp}&s=${sig}`;
}

export async function verifyChartToken(id: string, exp: string, sig: string) {
  if (!/^\d+$/.test(id) || !/^\d+$/.test(exp) || !/^[A-Za-z0-9_-]+$/.test(sig)) return false;
  if (Number(exp) < Math.floor(Date.now() / 1000)) return false;
  const expected = await sign(id, Number(exp));
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}
