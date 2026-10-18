import { afterEach, describe, expect, it, vi } from 'vitest';
import { JSDOM } from 'jsdom';
import { installCompactPaste } from '../src/renderer/compact-paste.js';

const longText = 'Long message! '.repeat(45);
function setup() {
  const dom = new JSDOM('<textarea id="draft"></textarea><div id="card"><span id="summary"></span><p id="preview"></p><span id="hint"></span><button id="expand"></button></div><button id="toggle"></button>');
  const document = dom.window.document;
  const get = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
  const input = get<HTMLTextAreaElement>('draft');
  let currentOwner = 'chat-a';
  const controller = installCompactPaste({
    input, card: get('card'), summary: get('summary'), preview: get('preview'),
    hint: get('hint'), expand: get<HTMLButtonElement>('expand'), toggle: get<HTMLButtonElement>('toggle'),
    owner: () => currentOwner,
    translate: (key, args) => key.replace(/\{(\d+)\}/g, (_, n: string) => String(args?.[Number(n)] ?? ''))
  });
  function paste(text: string, file = false) {
    const event = new dom.window.Event('paste', { bubbles: true, cancelable: true }) as unknown as ClipboardEvent;
    Object.defineProperty(event, 'clipboardData', { value: {
      getData: () => text, files: file ? [{ name: 'test.png' }] : [],
      items: file ? [{ kind: 'file' }] : [{ kind: 'string' }]
    } });
    input.dispatchEvent(event);
    // Mimic browser native paste: the implementation does not preventDefault or insert data.
    if (!event.defaultPrevented && !file) {
      input.value += text;
      input.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    }
    return event;
  }
  return { dom, input, controller, paste, get, switchOwner: (next: string) => { currentOwner = next; } };
}

describe('visual compact paste', () => {
  afterEach(() => vi.useRealTimers());
  it('keeps original value through native long paste and reversible expansion', () => {
    vi.useFakeTimers();
    const f = setup();
    const event = f.paste(longText);
    expect(event.defaultPrevented).toBe(false);
    vi.runAllTimers();
    expect(f.input.value).toBe(longText);
    expect(f.input.hidden).toBe(true);
    expect(f.get('preview').textContent).toBe(longText.slice(0, 180));
    f.get<HTMLButtonElement>('expand').click();
    expect(f.input.hidden).toBe(false);
    expect(f.input.value).toBe(longText);
    f.get<HTMLButtonElement>('toggle').click();
    expect(f.input.value).toBe(longText);
    f.controller.dispose();
  });
  it('ignores short pastes and files, but permits manual compaction of long drafts', () => {
    vi.useFakeTimers();
    const f = setup();
    f.paste('short');
    vi.runAllTimers();
    expect(f.input.hidden).toBe(false);
    f.paste(longText, true);
    vi.runAllTimers();
    expect(f.input.hidden).toBe(false);
    f.input.value = longText;
    f.controller.sync();
    f.get<HTMLButtonElement>('toggle').click();
    expect(f.input.hidden).toBe(true);
    f.controller.dispose();
  });
  it('does not collapse a late paste after owner change or draft restoration', () => {
    vi.useFakeTimers();
    const f = setup();
    f.paste(longText);
    f.switchOwner('chat-b');
    f.input.value = 'restored text';
    f.controller.sync();
    vi.runAllTimers();
    expect(f.input.value).toBe('restored text');
    expect(f.input.hidden).toBe(false);
    f.input.value = longText;
    f.controller.sync();
    f.get<HTMLButtonElement>('toggle').click();
    expect(f.input.hidden).toBe(true);
    f.controller.reset();
    expect(f.input.hidden).toBe(false);
    expect(f.input.value).toBe(longText);
    f.controller.dispose();
  });
  it('never renders pasted HTML as markup', () => {
    vi.useFakeTimers();
    const f = setup();
    const text = '<img src=x onerror=alert(1)>'.repeat(25);
    f.paste(text);
    vi.runAllTimers();
    expect(f.get('preview').querySelector('img')).toBeNull();
    expect(f.input.value).toBe(text);
    f.controller.dispose();
  });
  it('collapses eight lines even below the character limit, and expands on later editing', () => {
    vi.useFakeTimers();
    const f = setup();
    const lines = 'a\nb\nc\nd\ne\nf\ng\nh';
    f.paste(lines);
    vi.runAllTimers();
    expect(f.input.hidden).toBe(true);
    expect(f.input.value).toBe(lines);
    f.get<HTMLButtonElement>('expand').click();
    f.input.value += '\nnew edit';
    f.input.dispatchEvent(new f.dom.window.Event('input'));
    expect(f.input.hidden).toBe(false);
    expect(f.input.value).toBe(lines + '\nnew edit');
    f.controller.dispose();
  });
  it('does not show a stale compact control after a programmatic send clears the draft', () => {
    vi.useFakeTimers();
    const f = setup();
    f.paste(longText);
    vi.runAllTimers();
    expect(f.input.hidden).toBe(true);
    // The real composer resets before clearing and then reconciles from
    // paintComposerImages; programmatic textarea.value changes have no input event.
    f.controller.reset();
    f.input.value = '';
    f.controller.sync();
    expect(f.input.hidden).toBe(false);
    expect(f.get<HTMLButtonElement>('toggle').hidden).toBe(true);
    expect(f.get('card').hidden).toBe(true);
    expect(f.input.value).toBe('');
    f.controller.dispose();
  });
});
