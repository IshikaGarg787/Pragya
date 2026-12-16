import test from 'node:test';
import assert from 'node:assert/strict';
import { TicketModel } from '../src/models/Ticket.js';
import { answerSupportChat } from '../src/services/supportChatService.js';

test('dashboard questions and follow-ups return grounded answers without Ollama', async (t) => {
  const tickets = [{
    ticketNumber: 'OP-12345678-ABCD', subject: 'Login error', description: 'Unable to sign in',
    category: 'Assistance', status: 'in_progress', priority: 'high', assignedTo: { name: 'Alex' },
    createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-01-02'),
    responses: [{ visibility: 'internal', message: 'Private note' }, { visibility: 'public', message: 'Investigating login' }],
  }];
  let lastFilter: unknown;
  t.mock.method(TicketModel, 'find', ((filter: unknown) => {
    lastFilter = filter;
    const chain = { select: () => chain, populate: () => chain, sort: () => chain, limit: () => chain, lean: async () => tickets };
    return chain;
  }) as any);
  const ask = (role: 'customer' | 'it_team', ...questions: string[]) =>
    answerSupportChat({ role, userId: 'user-123', messages: questions.map(content => ({ role: 'user', content })) });

  const customer = [
    ['How do I track a ticket?', /My tickets/i],
    ['How do I raise a support ticket?', /Raise a ticket/i],
    ['What does my ticket status mean?', /Open means/i],
    ['How do I check my resolution time estimate?', /prediction/i],
    ['How do I check my ticket SLA?', /SLA/i],
    ['How do I see replies from support?', /public/i],
  ] as const;
  const it = [
    ['Where do I find tickets assigned to me?', /My tickets/i],
    ['How do I update ticket status?', /In progress/i],
    ['How do I reply to a customer?', /public reply/i],
    ['How is ticket priority calculated?', /automatic priority/i],
    ['How do I check ticket SLA?', /SLA/i],
    ['How do I reassign a ticket?', /admin/i],
  ] as const;
  for (const [role, questions] of [['customer', customer], ['it_team', it]] as const) {
    for (const [question, expected] of questions) {
      const result = await ask(role, question);
      assert.equal(result.mode, 'static_data', question);
      assert.match(result.answer, expected, question);
      assert.doesNotMatch(result.answer, /Private note/, question);
    }
  }
  const status = await ask('customer', 'progress of OP-12345678-ABCD');
  assert.match(status.answer, /In progress/);
  assert.match(status.answer, /Investigating login/);
  assert.doesNotMatch(status.answer, /Private note/);
  assert.equal((lastFilter as any).ownerUserId, 'user-123');
  const follow = await ask('customer', 'progress of OP-12345678-ABCD', 'and now?');
  assert.match(follow.answer, /OP-12345678-ABCD/);
  assert.match((await ask('customer', 'What is my ticket priority?')).answer, /Priority: high/);
  assert.match((await ask('it_team', 'Who is assigned to OP-12345678-ABCD?')).answer, /Alex/);
  assert.match((await ask('customer', 'What is my ticket resolution estimate?')).answer, /No resolution estimate/);
});
