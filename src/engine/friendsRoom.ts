// Sala de amigos assíncrona honesta: código + desafio, sem fingir PvP ao vivo.
export function makeRoomCode(seed: string): string {
  let h = 2166136261;
  for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let out = ''; let x = h >>> 0;
  for (let i = 0; i < 6; i++) { out += chars[x % chars.length]; x = Math.floor(x / chars.length) + i * 7; }
  return out;
}
export function normalizeRoomCode(code: string): string | null {
  const c = code.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  return /^[A-Z0-9]{6}$/.test(c) ? c : null;
}
export function friendsRoomShareText(name: string, code: string, overall?: number): string {
  return `⚽ Sala de amigos no Bola na Rede! Sou ${name}${overall ? ` (OVR ${overall})` : ''}. Entra com o código ${code} na Arena e tenta fazer melhor que eu: https://bolanarede.davirian.live/online?sala=${code}`;
}
export function roomCodeFromUrl(search: string): string | null {
  return normalizeRoomCode(new URLSearchParams(search).get('sala') ?? '');
}
