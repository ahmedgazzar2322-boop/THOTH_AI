'use strict';

const assert = require('assert');
const gdriveSyncEngine = require('../gdrive_sync_engine');

console.log('Testing Google Drive Admin Sync Engine Architecture...');

// 1. Verify getStatus structure
const status = gdriveSyncEngine.getStatus();
assert.strictEqual(status.ok, true, 'getStatus must return ok: true');
assert.strictEqual(typeof status.authenticated, 'boolean', 'status.authenticated must be a boolean');
assert.strictEqual(status.autoSyncEnabled, true, 'autoSyncEnabled must default to true');
assert.strictEqual(status.syncIntervalMinutes, 15, 'syncIntervalMinutes must default to 15');
assert.ok(Array.isArray(status.foldersTracked), 'foldersTracked must be an array');
assert.ok(status.foldersTracked.includes('data'), 'Must track data folder');
assert.ok(status.foldersTracked.includes('outputs'), 'Must track outputs folder');
assert.ok(status.foldersTracked.includes('backups'), 'Must track backups folder');
console.log('✔ Google Drive Sync Engine: Status schema verified');

// 2. Verify checkAuthStatus runs without exceptions
const authStatus = gdriveSyncEngine.checkAuthStatus();
assert.strictEqual(typeof authStatus.authenticated, 'boolean', 'checkAuthStatus must return authenticated boolean');
console.log('✔ Google Drive Sync Engine: Auth check execution verified');

// 3. Verify syncAllFolders handles unauthenticated state gracefully
(async () => {
  const syncRes = await gdriveSyncEngine.syncAllFolders();
  assert.strictEqual(syncRes.ok, false, 'Unauthenticated sync must return ok: false');
  assert.ok(syncRes.error.includes('authenticated') || syncRes.error.includes('OAuth'), 'Must explain auth requirement');
  console.log('✔ Google Drive Sync Engine: Unauthenticated sync guard verified');

  console.log('\nAll Google Drive Admin Sync Engine tests passed successfully!');
  process.exit(0);
})();
