import { test } from 'node:test';
import assert from 'node:assert/strict';
import { limiteLongo, segundosDeEspera } from './limite-groq.js';

// Mensagens reais do Groq (a de RPM foi copiada do registo do vídeo longo de 01/12/2026).
const RPM = 'Rate limit reached for model `whisper-large-v3-turbo` in organization `org_x` service tier `on_demand` on requests per minute (RPM): Limit 20, Used 20';
const RPD = 'Rate limit reached for model `openai/gpt-oss-120b` in organization `org_x` service tier `on_demand` on requests per day (RPD): Limit 100, Used 100';
const TPD = 'Rate limit reached ... on tokens per day (TPD): Limit 200000';
const ASH = 'Rate limit reached ... on audio seconds per hour (ASH): Limit 1800';
const TPM = 'Rate limit reached ... on tokens per minute (TPM): Limit 8000';

test('por dia e por hora contam como limite longo', () => {
  assert.equal(limiteLongo(RPD), true);
  assert.equal(limiteLongo(TPD), true);
  assert.equal(limiteLongo(ASH), true);
});

test('por minuto NÃO é limite longo (caso de controlo)', () => {
  assert.equal(limiteLongo(RPM), false);
  assert.equal(limiteLongo(TPM), false);
  assert.equal(limiteLongo(''), false);
  assert.equal(limiteLongo(undefined), false);
});

const cab = (v) => ({ get: (n) => (n === 'retry-after' ? v : null) });

test('usa o retry-after do servidor, com 1 s de folga', () => {
  assert.equal(segundosDeEspera(cab('7'), 1), 8);
  assert.equal(segundosDeEspera(cab('2.3'), 3), 4);
});

test('sem retry-after, mantém a espera antiga (20 s × tentativa)', () => {
  assert.equal(segundosDeEspera(cab(null), 1), 20);
  assert.equal(segundosDeEspera(undefined, 2), 40);
});

test('nunca passa do teto', () => {
  assert.equal(segundosDeEspera(cab('3600'), 1), 60);
  assert.equal(segundosDeEspera(cab(null), 5), 60);
});
