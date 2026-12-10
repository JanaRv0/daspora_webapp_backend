const test = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

test('backend imports and HTML sanitization work without require(ESM) support', () => {
  const script = `
    const assert = require('node:assert/strict');
    const { cleanRichContent, visibleText } = require('./dist/common/rich-content');
    require('./dist/modules/app.module');
    const safe = cleanRichContent('<p>Hello <strong>team</strong></p><script>alert(1)</script><img src=x onerror=alert(1)>');
    assert.equal(safe, '<p>Hello <strong>team</strong></p>');
    for (const href of ['javascript:alert(1)', 'jav&#0000097;script:alert(1)', 'data:text/html,bad', '//evil.example']) {
      const cleaned = cleanRichContent('<a href="' + href + '" onclick="alert(1)">link</a>');
      assert.ok(!cleaned.includes('href='), cleaned);
      assert.ok(!cleaned.includes('onclick'), cleaned);
    }
    const link = cleanRichContent('<a href="https://example.org">Source</a>');
    assert.ok(link.includes('href="https://example.org"'));
    assert.ok(link.includes('rel="noopener noreferrer"'));
    assert.equal(visibleText('<p>Health research</p>', 'html'), 'Health research');
    console.log('CommonJS backend startup imports and sanitization passed');
  `;
  const result = execFileSync(process.execPath, ['--no-experimental-require-module', '-e', script], {
    cwd: path.resolve(__dirname, '..'),
    env: { ...process.env, DATABASE_URL: 'postgresql://test:test@127.0.0.1:5432/test' },
    encoding: 'utf8',
    timeout: 60000,
  });
  assert.match(result, /sanitization passed/);
});
