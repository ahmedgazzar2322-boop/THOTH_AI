'use strict';

const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const { WAPilotClient, normalizePhone } = require('../wapilot_client');

describe('WAPilot Client & Webhook Unit Tests', () => {
  const client = new WAPilotClient({
    token: 'ead0NtVwMLVsthynESurkpLu8tOj4lyiBhIdeKMckP',
    instanceId: 'instance3380'
  });

  test('Egyptian phone normalization', () => {
    assert.equal(normalizePhone('01043031932'), '201043031932');
    assert.equal(normalizePhone('+201043031932'), '201043031932');
    assert.equal(normalizePhone('201043031932@c.us'), '201043031932');
    assert.equal(normalizePhone('00201100093333'), '201100093333');
    assert.equal(normalizePhone('01100093333'), '201100093333');
  });

  test('Parses message webhook payload accurately', () => {
    const rawPayload = {
      event: 'message',
      instance_id: 'instance3380',
      message: {
        id: 'msg_98765',
        chat_id: '201043031932@c.us',
        text: 'Hello Thoth AI'
      }
    };

    const parsed = client.parseWebhook(rawPayload);
    assert.ok(parsed);
    assert.equal(parsed.event, 'message');
    assert.equal(parsed.id, 'msg_98765');
    assert.equal(parsed.phone, '201043031932');
    assert.equal(parsed.text, 'Hello Thoth AI');
    assert.equal(parsed.instanceId, 'instance3380');
  });

  test('Handles message.any webhook payload safely', () => {
    const rawPayload = {
      event: 'message.any',
      instance_id: 'instance3380',
      payload: { ack: 2, id: 'msg_123' }
    };

    const parsed = client.parseWebhook(rawPayload);
    assert.ok(parsed);
    assert.equal(parsed.event, 'message.any');
    assert.equal(parsed.data.ack, 2);
  });
});
