const { test } = require('node:test');
const assert = require('node:assert/strict');
const { databaseError } = require('../dist/common/error-response');
test('known database, network and storage errors use readable messages', () => {
  for (const code of [
    '23505',
    '23503',
    '23502',
    '23514',
    '22001',
    '22P02',
    '22007',
    '40001',
    '40P01',
    '53300',
    '57P01',
    'ECONNREFUSED',
    'ECONNRESET',
    'ETIMEDOUT',
    'ENOSPC',
    'EACCES',
  ]) {
    const error = databaseError(code);
    assert.ok(error.statusCode >= 400 && error.statusCode < 505);
    assert.ok(error.message.length > 20);
    assert.ok(!error.message.includes(code));
  }
});
test('unknown errors have a safe fallback', () => {
  const error = databaseError('SECRET_SQL_ERROR');
  assert.equal(error.statusCode, 500);
  assert.equal(error.code, 'UNEXPECTED_ERROR');
  assert.ok(!error.message.includes('SECRET'));
});
