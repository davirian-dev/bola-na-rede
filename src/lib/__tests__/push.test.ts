import { describe, expect, it } from 'vitest';
import { checkVapidPublicKey, urlBase64ToUint8Array } from '../push';

// Chave de teste: 65 bytes (0x04 + 64 zeros) em base64url. NÃO é uma chave
// real de servidor — só serve para exercitar o formato.
function fakeKeyBase64Url(): string {
  const bytes = new Uint8Array(65);
  bytes[0] = 0x04;
  let binary = '';
  bytes.forEach((b) => {
    binary += String.fromCharCode(b);
  });
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

describe('checkVapidPublicKey', () => {
  it('sem env -> missing (estado atual: UI mostra indisponível)', () => {
    expect(checkVapidPublicKey(undefined).status).toBe('missing');
    expect(checkVapidPublicKey(null).status).toBe('missing');
    expect(checkVapidPublicKey('').status).toBe('missing');
    expect(checkVapidPublicKey('   ').status).toBe('missing');
  });

  it('placeholder do .env.example -> placeholder, nunca tratado como chave', () => {
    expect(checkVapidPublicKey('your-vapid-public-key-here').status).toBe('placeholder');
    expect(checkVapidPublicKey('xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx').status).toBe('placeholder');
  });

  it('lixo / tamanho errado -> invalid', () => {
    expect(checkVapidPublicKey('abc').status).toBe('invalid');
    expect(checkVapidPublicKey('!!!!').status).toBe('invalid');
    // 65 bytes mas sem o prefixo 0x04 de ponto não comprimido
    const wrongPrefix = btoa(String.fromCharCode(...new Uint8Array(65)))
      .replace(/\+/g, '-')
      .replace(/\//g, '_')
      .replace(/=+$/, '');
    expect(checkVapidPublicKey(wrongPrefix).status).toBe('invalid');
  });

  it('formato P-256 válido -> ok com a chave normalizada', () => {
    const key = fakeKeyBase64Url();
    const check = checkVapidPublicKey(`  ${key}  `);
    expect(check.status).toBe('ok');
    expect(check.key).toBe(key);
  });
});

describe('urlBase64ToUint8Array', () => {
  it('decodifica base64url sem padding', () => {
    const bytes = urlBase64ToUint8Array(fakeKeyBase64Url());
    expect(bytes.length).toBe(65);
    expect(bytes[0]).toBe(0x04);
  });
});
