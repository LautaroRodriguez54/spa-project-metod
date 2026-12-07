import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hashSessionToken,
  hashPassword,
  verifyPassword,
} from '../../backend/dist/modules/auth/auth.crypto.js';

test('hashSessionToken es determinista y no expone el token original', () => {
  const token = 'token-de-prueba';
  const hash = hashSessionToken(token);

  assert.equal(hash, hashSessionToken(token));
  assert.notEqual(hash, token);
  assert.match(hash, /^[a-f0-9]{64}$/);
});

test('las contraseñas con scrypt se verifican correctamente', async () => {
  const hash = await hashPassword('clave-segura-123');

  assert.equal(await verifyPassword('clave-segura-123', hash), true);
  assert.equal(await verifyPassword('otra-clave', hash), false);
  assert.equal(await verifyPassword('clave-segura-123', 'formato-inválido'), false);
});
