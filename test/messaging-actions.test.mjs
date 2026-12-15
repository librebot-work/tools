import { it } from 'node:test';
import assert from 'node:assert/strict';
import { MESSAGING_CAPABILITIES, MESSAGING_CHAT_KINDS, validateFiles } from '../src/index.js';
import * as contract from '../src/contract.js';

const validate = (kind, capabilities, fields = {}, triggers) => validateFiles({
  'bot.yaml': JSON.stringify({
    formatVersion: 1,
    description: 'Use owner-bound messaging authority',
    modelRoles: [{ role: 'default', label: 'Main' }],
    actions: [{ key: 'inbox', kind, capabilities, ...fields }],
    triggers,
  }),
  'instructions.md': 'Only assist in the owner-selected conversations.',
  'README.md': '# Messenger',
});

it('exports portable capabilities and retains the messaging policy in the draft', async () => {
  const capabilities = ['read_messages', 'send_text', 'add_reaction', 'remove_reaction'];
  assert.deepEqual(MESSAGING_CAPABILITIES, capabilities);
  assert.equal(MESSAGING_CAPABILITIES, contract.MESSAGING_CAPABILITIES);
  assert.equal(MESSAGING_CHAT_KINDS, contract.MESSAGING_CHAT_KINDS);
  const fields = {
    label: 'Inbox',
    context: { allow: ['selected_chats'], maxChats: 4 },
    outbound: { allow: ['fixed_allowlist'], chatKinds: ['private', 'group', 'mpim', 'private_channel', 'public_channel'], maxChats: 2 },
    outboundDefaults: { maxActionsPerRun: 2, rateLimit: { maxActions: 5, windowSeconds: 60 }, reactionTargets: 'associated_messages' },
  };
  const result = await validate('messaging', capabilities, fields);
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  assert.deepEqual(result.draft.actions, [{ key: 'inbox', kind: 'messaging', capabilities, ...fields }]);
});

it('enforces separate WhatsApp and portable capability and chat-kind sets', async () => {
  for (const [kind, capabilities, fields, issue] of [
    ['messaging', ['set_reaction'], {}, 'capabilities[0]'],
    ['whatsapp', ['add_reaction'], {}, 'capabilities[0]'],
    ['whatsapp', ['send_text'], { outbound: { chatKinds: ['mpim'] } }, 'outbound.chatKinds'],
    ['messaging', ['send_text'], { outbound: { chatKinds: ['unknown'] } }, 'outbound.chatKinds'],
    ['messaging', ['send_text'], { outbound: { chatKinds: ['mpim', 'mpim'] } }, 'outbound.chatKinds'],
    ['messaging', ['send_text'], { context: { allow: ['selected_chats'] } }, 'context'],
    ['messaging', ['read_messages'], { outbound: { chatKinds: ['public_channel'] } }, 'outbound'],
    ['messaging', ['read_messages'], { outboundDefaults: { maxActionsPerRun: 2 } }, 'outboundDefaults'],
  ]) {
    const result = await validate(kind, capabilities, fields);
    assert.equal(result.ok, false);
    assert.ok(result.errors.some(error => error.field === `actions[0].${issue}`), JSON.stringify(result.errors));
  }
});

it('does not introduce a portable messaging trigger kind', async () => {
  const result = await validate('messaging', ['read_messages'], {}, [{
    key: 'incoming', label: 'Incoming', kind: 'messaging', eventTypes: ['message.created'],
    deciderInstructions: 'Decide whether to assist.', deciderActions: [],
  }]);
  assert.equal(result.ok, false);
  assert.ok(result.errors.some(error => error.field === 'triggers[0].kind'), JSON.stringify(result.errors));
});
