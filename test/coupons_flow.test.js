const test = require('node:test');
const assert = require('node:assert/strict');
const growthEngine = require('../growth_engine');

test('Coupon Management: Create, validate, toggle, and delete promo codes', () => {
  const testCode = 'TESTEGX99';

  // 1. Create promo code
  const createRes = growthEngine.createPromoCode({
    code: testCode,
    type: 'percent',
    value: 30,
    maxUses: 50,
    expiresDays: 14,
    affiliatePartner: 'Automated Test Partner',
    commissionPct: 10
  });

  assert.equal(createRes.ok, true, 'Coupon creation should return ok: true');
  assert.equal(createRes.promo.code, testCode);
  assert.equal(createRes.promo.value, 30);
  assert.equal(createRes.promo.isActive, true);

  // 2. Validate promo code
  const valRes = growthEngine.validatePromoCode(testCode);
  assert.equal(valRes.valid, true, 'Coupon should be valid');
  assert.equal(valRes.discount.value, 30);

  // 3. Toggle promo code to inactive
  const toggleRes = growthEngine.togglePromoCode(testCode, false);
  assert.equal(toggleRes.ok, true);
  assert.equal(toggleRes.isActive, false);

  // 4. Validate when inactive
  const valInactive = growthEngine.validatePromoCode(testCode);
  assert.equal(valInactive.valid, false, 'Inactive coupon must fail validation');

  // 5. Delete promo code
  const deleteRes = growthEngine.deletePromoCode(testCode);
  assert.equal(deleteRes.ok, true);
  assert.equal(deleteRes.code, testCode);

  // 6. Validation after deletion should fail
  const valDeleted = growthEngine.validatePromoCode(testCode);
  assert.equal(valDeleted.valid, false, 'Deleted coupon must fail validation');
});

test('Coupon Management: Fixed EGP discount validation math', () => {
  const fixedCode = 'FIXED50TEST';

  growthEngine.createPromoCode({
    code: fixedCode,
    type: 'fixed_egp',
    value: 50,
    maxUses: 10
  });

  const valRes = growthEngine.validatePromoCode(fixedCode);
  assert.equal(valRes.valid, true);
  assert.equal(valRes.discount.type, 'fixed_egp');
  assert.equal(valRes.discount.value, 50);

  // Cleanup
  growthEngine.deletePromoCode(fixedCode);
});
