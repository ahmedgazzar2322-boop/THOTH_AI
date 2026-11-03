'use strict';

const assert = require('assert');
const path = require('path');
const fs = require('fs');

const scannerAuth = require('../scanner_auth.js');
const growthEngine = require('../growth_engine.js');

async function runTests() {
  console.log('Testing InstaPay Payment Lifecycle & Founder Console Access Control...');

  // 1. Verify Master Developer Identity vs Client Identity
  const devUser = {
    id: 'client_dev_ahmed_hussein',
    username: 'Ahmed@sabeq.org',
    email: 'Ahmed@sabeq.org',
    role: 'developer',
    isDeveloper: true
  };

  const clientUser = {
    id: 'client_test_regular_user_1',
    username: '201099887766',
    email: 'trader@example.com',
    phone: '201099887766',
    role: 'client',
    isDeveloper: false
  };

  assert.strictEqual(scannerAuth.isMasterDeveloper(devUser), true, 'Ahmed Hussein must be recognized as Master Developer');
  assert.strictEqual(scannerAuth.isMasterDeveloper(clientUser), false, 'Regular client MUST NOT be recognized as Master Developer');
  console.log('✔ Master Developer gate strictly limits privileges to Ahmed Hussein');

  // 2. Token generation and decoding
  const devToken = scannerAuth.generateToken(devUser);
  const clientToken = scannerAuth.generateToken(clientUser);

  const decodedDev = scannerAuth.verifyToken(devToken);
  const decodedClient = scannerAuth.verifyToken(clientToken);

  assert.strictEqual(decodedDev.isDeveloper, true, 'Dev token must have isDeveloper: true');
  assert.strictEqual(decodedDev.role, 'developer', 'Dev token role must be developer');

  assert.strictEqual(decodedClient.isDeveloper, false, 'Client token MUST have isDeveloper: false');
  assert.strictEqual(decodedClient.role, 'client', 'Client token role must be client');
  console.log('✔ JWT sessions cleanly separate Developer from Client');

  // 3. User subscription status: Unpaid client vs Developer
  const devSub = growthEngine.computeSubscriptionStatus(devUser);
  assert.strictEqual(devSub.status, 'lifetime', 'Dev gets lifetime master access');
  assert.strictEqual(devSub.active, true, 'Dev access is active');

  const freshClient = { id: 'client_fresh_user', role: 'client', isDeveloper: false };
  const clientSub = growthEngine.computeSubscriptionStatus(freshClient);
  assert.strictEqual(clientSub.status, 'unpaid', 'New client defaults to unpaid');
  assert.strictEqual(clientSub.active, false, 'Unpaid client access is inactive');
  console.log('✔ Subscription engine strictly gates unpaid clients without granting developer status');

  // 4. Submit InstaPay payment for client
  const users = growthEngine.loadUsers();
  let testDbUser = users.find(u => u.id === 'client_test_payment_user');
  if (!testDbUser) {
    testDbUser = {
      id: 'client_test_payment_user',
      username: '201055554444',
      phone: '201055554444',
      displayName: 'Payment Tester',
      role: 'client',
      isDeveloper: false,
      isActive: true,
      allowedScanners: ['oneday', 'master', 'audit'],
      createdAt: Date.now()
    };
    users.push(testDbUser);
    growthEngine.saveUsers(users);
  }

  // Submit test payment
  const dummyBase64Receipt = 'data:image/png;base64,' + Buffer.from('TEST_RECEIPT_IMAGE_CONTENT').toString('base64');
  const submitRes = growthEngine.submitInstapayPayment({
    userId: testDbUser.id,
    referenceNumber: 'IP-9988776655',
    senderPhone: '01055554444',
    receiptImage: dummyBase64Receipt,
    planTier: 'monthly_1m'
  });

  assert.strictEqual(submitRes.ok, true, 'InstaPay submission must succeed');
  assert.ok(submitRes.paymentId, 'Payment ID must be returned');

  // Verify client is now in pending_verification status with provisional access
  const reloadedUsers = growthEngine.loadUsers();
  const pendingUser = reloadedUsers.find(u => u.id === testDbUser.id);
  assert.strictEqual(pendingUser.subscription.status, 'pending_verification', 'Status must be pending_verification');
  assert.strictEqual(pendingUser.role, 'client', 'User role MUST remain client');
  assert.strictEqual(pendingUser.isDeveloper, false, 'User MUST NOT be granted isDeveloper: true upon payment submission');

  // Verify computeSubscriptionStatus reflects pending status
  const pendingStatus = growthEngine.computeSubscriptionStatus(pendingUser);
  assert.strictEqual(pendingStatus.status, 'pending_verification');
  assert.strictEqual(pendingStatus.active, true, 'Provisional 24h window allows signal review');
  console.log('✔ InstaPay payment submission registers cleanly in queue with provisional review window');

  // 5. Founder 1-Click Approve Payment
  const approveRes = growthEngine.approvePayment(submitRes.paymentId);
  assert.strictEqual(approveRes.ok, true, 'Payment approval must succeed');
  assert.strictEqual(approveRes.payment.status, 'approved', 'Payment status must be approved');

  // Reload user and check subscription & role
  const afterApproveUsers = growthEngine.loadUsers();
  const approvedUser = afterApproveUsers.find(u => u.id === testDbUser.id);
  assert.strictEqual(approvedUser.subscription.status, 'active', 'User subscription must now be active');
  assert.strictEqual(approvedUser.role, 'client', 'CRITICAL: Approved user MUST REMAIN client');
  assert.strictEqual(approvedUser.isDeveloper, false, 'CRITICAL: Approved user MUST NOT have developer access');
  assert.strictEqual(scannerAuth.isMasterDeveloper(approvedUser), false, 'Approved user CANNOT access Founder Console');

  const approvedSubStatus = growthEngine.computeSubscriptionStatus(approvedUser);
  assert.strictEqual(approvedSubStatus.status, 'active');
  assert.strictEqual(approvedSubStatus.active, true);
  assert.ok(approvedSubStatus.daysLeft >= 29, 'Active days remaining must be at least 29');
  console.log('✔ Founder 1-Click Approval activates paid subscription WITHOUT granting access to Founder Console');

  // Clean up test data
  const finalUsers = growthEngine.loadUsers().filter(u => u.id !== 'client_test_payment_user');
  growthEngine.saveUsers(finalUsers);

  const paymentsFile = path.join(__dirname, '..', 'data', 'payment_queue.json');
  if (fs.existsSync(paymentsFile)) {
    try {
      const q = JSON.parse(fs.readFileSync(paymentsFile, 'utf8')).filter(p => p.id !== submitRes.paymentId);
      fs.writeFileSync(paymentsFile, JSON.stringify(q, null, 2), 'utf8');
    } catch (_) {}
  }

  // 6. Google Sign-In Lockdown Test (Exact user from report: a62100747@gmail.com / aHMED)
  console.log('\nTesting Google Sign-In Lockdown for "aHMED" (a62100747@gmail.com)...');
  const googleAuthRes = await scannerAuth.authenticateGoogleUser({
    email: 'a62100747@gmail.com',
    displayName: 'aHMED',
    uid: 'google_uid_test_ahmed_report'
  });

  assert.strictEqual(googleAuthRes.ok, true, 'Google auth must succeed');
  assert.strictEqual(googleAuthRes.isDeveloper, false, 'CRITICAL: Google login MUST return isDeveloper: false');
  assert.strictEqual(googleAuthRes.user.role, 'client', 'CRITICAL: Google login role MUST be client');
  assert.strictEqual(googleAuthRes.user.isDeveloper, false, 'CRITICAL: Google user isDeveloper MUST be false');
  assert.strictEqual(googleAuthRes.redirect, '/terminal', 'Google user MUST redirect to /terminal (NOT /dashboard or /developer)');

  const decodedGoogleToken = scannerAuth.verifyToken(googleAuthRes.token);
  assert.strictEqual(decodedGoogleToken.isDeveloper, false, 'Decoded token MUST have isDeveloper: false');
  assert.strictEqual(decodedGoogleToken.role, 'client', 'Decoded token MUST have role: client');
  assert.strictEqual(scannerAuth.isMasterDeveloper(decodedGoogleToken), false, 'Master dev check MUST reject Google token');
  assert.strictEqual(scannerAuth.isMasterDeveloper(googleAuthRes.user), false, 'Master dev check MUST reject Google user');

  // Submit and approve payment for this Google user to ensure payment approval NEVER grants developer access
  const googlePaymentRes = growthEngine.submitInstapayPayment({
    userId: googleAuthRes.user.id,
    referenceNumber: 'IP-GOOGLE-12345',
    senderPhone: '01011112222',
    receiptImage: dummyBase64Receipt,
    planTier: 'monthly_1m'
  });
  assert.strictEqual(googlePaymentRes.ok, true);

  const approveGoogleRes = growthEngine.approvePayment(googlePaymentRes.paymentId);
  assert.strictEqual(approveGoogleRes.ok, true);

  const reloadedGoogleUsers = growthEngine.loadUsers();
  const approvedGoogleUser = reloadedGoogleUsers.find(u => u.id === googleAuthRes.user.id);
  assert.strictEqual(approvedGoogleUser.subscription.status, 'active', 'Subscription must be active after approval');
  assert.strictEqual(approvedGoogleUser.role, 'client', 'CRITICAL: Google user MUST REMAIN client after payment approval');
  assert.strictEqual(approvedGoogleUser.isDeveloper, false, 'CRITICAL: Google user MUST NOT get developer rights after payment approval');
  assert.strictEqual(scannerAuth.isMasterDeveloper(approvedGoogleUser), false, 'CRITICAL: Google user CANNOT access Founder Console');
  console.log('✔ Google Sign-In with name "aHMED" and payment approval strictly locked down to client role');

  // 7. General Name and Alias Privilege Injection Resilience
  console.log('\nTesting Name/Alias Injection Resilience...');
  const impostorAccounts = [
    { username: 'ahmed', displayName: 'Ahmed Hussein', email: 'ahmedhussein23220@gmail.com', authProvider: 'google' },
    { username: 'admin', displayName: 'Administrator', email: 'admin@gmail.com', authProvider: 'local' },
    { username: 'developer', displayName: 'Developer Master', email: 'dev@external.com', authProvider: 'local' },
    { username: 'ahmed@sabeq.org', authProvider: 'google', email: 'ahmed@sabeq.org' } // OAuth attempt with master email
  ];

  for (const imp of impostorAccounts) {
    assert.strictEqual(scannerAuth.isMasterDeveloper(imp), false, `Impostor ${imp.email || imp.username} MUST NOT be recognized as Master Dev`);
    assert.strictEqual(growthEngine.isMasterDeveloper(imp), false, `Growth Engine MUST NOT recognize impostor ${imp.email || imp.username}`);
  }
  console.log('✔ All name/alias impostor attacks successfully rejected');

  // Clean up Google test user and payment
  const cleanedUsers = growthEngine.loadUsers().filter(u => u.id !== googleAuthRes.user.id);
  growthEngine.saveUsers(cleanedUsers);

  if (fs.existsSync(paymentsFile)) {
    try {
      const q = JSON.parse(fs.readFileSync(paymentsFile, 'utf8')).filter(p => p.id !== googlePaymentRes.paymentId);
      fs.writeFileSync(paymentsFile, JSON.stringify(q, null, 2), 'utf8');
    } catch (_) {}
  }

  console.log('\nAll InstaPay and Founder Console Access Control tests passed successfully!');
}

runTests().catch(err => {
  console.error('Test failure:', err);
  process.exit(1);
});
