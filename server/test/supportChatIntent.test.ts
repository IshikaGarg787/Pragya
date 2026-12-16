import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeChat } from '../src/services/supportChatIntent.js';

const analyze = (...questions: string[]) => analyzeChat(questions.map(content => ({ role: 'user', content })));

test('recognizes typo, Hindi and Hinglish status requests', () => {
  for (const question of ['progree of ticket raised?', 'मेरे टिकट की स्थिति क्या है?', 'mere ticket ka status kya hai']) {
    assert.equal(analyze(question).statusQuestion, true, question);
  }
});

test('distinguishes instructions and definitions from live status', () => {
  for (const question of ['How do I track a ticket?', 'ticket status ka matlab kya hai', 'kahan ticket status dekhu']) {
    assert.equal(analyze(question).statusQuestion, false, question);
  }
});

test('follow-ups retain topic and ticket ID, explicit topics take precedence', () => {
  assert.equal(analyze('status of OPS-123', 'and now?').statusQuestion, true);
  assert.deepEqual(analyze('status of OPS-123', 'aur ab?').ticketIds, ['OPS-123']);
  assert.equal(analyze('status of OPS-123', 'how do I check SLA?').topic, 'sla');
  assert.deepEqual(analyze('status of OPS-123', 'how do I raise a ticket?').ticketIds, []);
});

test('ticket ID is preserved for explicit lookup', () => {
  assert.deepEqual(analyze('progress of PRG-20261030-ABC123').ticketIds, ['PRG-20261030-ABC123']);
});
