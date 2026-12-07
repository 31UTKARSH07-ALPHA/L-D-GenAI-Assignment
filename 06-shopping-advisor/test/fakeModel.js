import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { AIMessage } from '@langchain/core/messages';

/**
 * Offline stand-in for Gemini: returns scripted AIMessages in order so the real
 * createAgent loop (tool selection -> tool execution -> final answer) can be tested
 * without network access. A script step may be a function of the messages seen so far.
 */
export class ScriptedChatModel extends BaseChatModel {
  constructor(steps) {
    super({});
    this.steps = steps;
    this.calls = [];
  }

  _llmType() {
    return 'scripted';
  }

  bindTools(tools) {
    this.boundToolNames = tools.map((t) => t.name);
    return this;
  }

  async _generate(messages) {
    this.calls.push(messages);
    const step = this.steps[this.calls.length - 1];
    if (!step) throw new Error('ScriptedChatModel ran out of steps');
    const message = typeof step === 'function' ? step(messages) : step;
    return { generations: [{ text: typeof message.content === 'string' ? message.content : '', message }] };
  }
}

export const callTools = (...calls) =>
  new AIMessage({
    content: '',
    tool_calls: calls.map(([name, args], i) => ({ id: `call_${Date.now()}_${i}`, name, args, type: 'tool_call' })),
  });

export const answer = (text) => new AIMessage(text);
