import { describe, expect, it } from 'vitest';
import { friendsRoomShareText, makeRoomCode, normalizeRoomCode, roomCodeFromUrl } from '../friendsRoom';
describe('sala de amigos', () => {
  it('código estável e válido', () => { expect(makeRoomCode('davi')).toBe(makeRoomCode('davi')); expect(normalizeRoomCode(makeRoomCode('davi'))).toBeTruthy(); });
  it('link com código', () => { expect(friendsRoomShareText('Davi','ABC234',72)).toContain('sala=ABC234'); expect(roomCodeFromUrl('?sala=abc234')).toBe('ABC234'); expect(roomCodeFromUrl('?sala=x')).toBeNull(); });
});
