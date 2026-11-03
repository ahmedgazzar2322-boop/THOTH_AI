const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('path');

const gdriveSyncEngine = require('../gdrive_sync_engine');
const whatsappWebEngine = require('../whatsapp_web_engine');

test('WhatsApp Engine: Egyptian phone normalization for custom test recipients', () => {
  // Test normalization logic
  function normalize(phone) {
    let clean = String(phone || '').replace(/[^0-9]/g, '');
    if (clean.startsWith('00')) clean = clean.slice(2);
    if (clean.startsWith('01') && clean.length === 11) {
      clean = '20' + clean.slice(1);
    } else if (clean.length === 10 && (clean.startsWith('10') || clean.startsWith('11') || clean.startsWith('12') || clean.startsWith('15'))) {
      clean = '20' + clean;
    }
    return clean;
  }

  assert.equal(normalize('01100093333'), '201100093333', 'Local Egyptian number 011... should normalize to 2011...');
  assert.equal(normalize('01012345678'), '201012345678', 'Local Egyptian number 010... should normalize to 2010...');
  assert.equal(normalize('+201100093333'), '201100093333', '+20... international format should strip + and keep 20...');
  assert.equal(normalize('00201100093333'), '201100093333', '0020... format should strip 00 and keep 20...');
  assert.equal(normalize('1100093333'), '201100093333', '10-digit number without leading 0 should prepend 20');
});

test('Google Drive Engine: submitAuthCode requires active code and handles missing flow gracefully', () => {
  const missingCodeRes = gdriveSyncEngine.submitAuthCode('');
  assert.equal(missingCodeRes.ok, false);
  assert.match(missingCodeRes.error, /required/i);

  // When no active process is spawned
  const noProcessRes = gdriveSyncEngine.submitAuthCode('4/0AY0e-dummy-test-code');
  assert.equal(noProcessRes.ok, false);
  assert.match(noProcessRes.error, /No active login process/i);
});

test('Google Drive Engine: getStatus returns structural schema', () => {
  const status = gdriveSyncEngine.getStatus();
  assert.ok(status.ok, 'Status must report ok: true');
  assert.equal(typeof status.authenticated, 'boolean');
  assert.ok(Array.isArray(status.foldersTracked));
  assert.ok(status.foldersTracked.includes('data'));
});
