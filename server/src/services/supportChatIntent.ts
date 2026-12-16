type Message = { role: 'user' | 'assistant'; content: string };

const aliases: Record<string, string> = {
  progree: 'progress', progess: 'progress', progres: 'progress', tickte: 'ticket',
  tickit: 'ticket', ticketen: 'ticket', staus: 'status', statuss: 'status',
  sthiti: 'status', stithi: 'status', haal: 'status', update: 'update',
  sla: 'sla', assign: 'assignment', assigned: 'assignment', reassign: 'assignment',
  resolve: 'resolution', resolved: 'resolution', solving: 'resolution',
  टिकट: 'ticket', स्थिति: 'status', प्रगति: 'progress', अपडेट: 'update',
  प्राथमिकता: 'priority', समय: 'time', शिकायत: 'complaint',
};

export function normalizeChatText(value: string) {
  return value.toLowerCase().normalize('NFKC').replace(/[\p{L}\p{M}\p{N}]+/gu, word => aliases[word] ?? word);
}

const topics: Array<[string, RegExp]> = [
  ['sla', /\b(sla|deadline|breach|service level)\b/i],
  ['priority', /\b(priority|priorit\w*|urgent|severity|प्राथमिकता)\b/i],
  ['assignment', /\b(assign\w*|reassign\w*|owner|allocation|teammate)\b/i],
  ['reply', /\b(reply|replies|respond|response|internal note|public note)\b/i],
  ['estimate', /\b(estimate\w*|resolution time|how long|kab tak|kitna time|kitne ghante)\b/i],
  ['create', /\b(raise|create|submit|new|banao|banau|banaye|register)\b.*\b(ticket|issue|complaint)\b|\b(ticket|issue)\b.*\b(raise|create|banao|banau)\b/i],
  ['status', /\b(status|progress|track\w*|update\w*|current stage|kahan tak|kaha tak|kya hua|how is it going)\b/i],
  ['work', /\b(queue|dashboard|assigned work|my work|overview)\b/i],
];

export function analyzeChat(messages: Message[]) {
  const latest = messages.at(-1)?.content ?? '';
  const normalized = normalizeChatText(latest);
  const explicitTopic = topics.find(([, pattern]) => pattern.test(normalized))?.[0];
  const followUp = /^(?:and|also|then|so|why|what about|how about|tell me more|more details|explain that|it|this|that|aur|phir|fir|toh|uska|uski|uske|iska|iski|iske|isme|usme|ye|yeh|woh|vo|kyu|kyun|ab)\b/i.test(normalized.trim())
    || /\b(aur batao|more about that|iske baare mein)\b/i.test(normalized);
  const prior = messages.slice(0, -1).filter(m => m.role === 'user').slice(-4).reverse();
  const priorTopic = prior.map(m => topics.find(([, pattern]) => pattern.test(normalizeChatText(m.content)))?.[0]).find(Boolean);
  const topic = explicitTopic ?? (followUp ? priorTopic : undefined);
  const idPattern = /\b[A-Z][A-Z0-9]{1,15}[-_][A-Z0-9-]*\d[A-Z0-9-]*\b/gi;
  const explicitIds = latest.match(idPattern) ?? [];
  const priorIds = followUp ? prior.flatMap(m => m.content.match(idPattern) ?? []).slice(0, 1) : [];
  const ticketIds = explicitIds.length ? explicitIds : priorIds;
  const meaning = /\b(meaning|means|meaning of|what does|definition|matlab)\b/i.test(normalized);
  const procedural = /\b(how (?:do|can|to|should)|where (?:do|can|is)|kaise|steps|meaning|means|matlab|definition)\b/i.test(normalized)
    || /\b(kahan|kaha)\b/i.test(normalized) && !/\b(kahan tak|kaha tak)\b/i.test(normalized);
  const statusQuestion = topic === 'status' && !meaning && !procedural;
  const language = /[\u0900-\u097F]/u.test(latest) ? 'hindi' as const
    : /\b(kya|kaise|mujhe|mera|meri|mere|batao|btao|chahiye|hai|hain|kr|karna|kahan|kaha|kidhar|dikhao|banao|banau|kyu|kyon|uska|uski|iska|iski|aur|toh)\b/i.test(latest) ? 'hinglish' as const : 'english' as const;
  const ticketDetailQuestion = !procedural && ['priority', 'assignment', 'estimate', 'sla'].includes(topic ?? '')
    && (ticketIds.length > 0 || /\b(my|mera|meri|mere|apna|apne|this|iska|uska)\b/i.test(normalized));
  return { latest, normalized, topic, followUp, ticketIds, statusQuestion, ticketDetailQuestion, procedural, language };
}
