/** Visual-only long-paste preview. The composer textarea always owns the complete draft. */
export interface CompactPasteOptions {
  input: HTMLTextAreaElement;
  card: HTMLElement;
  summary: HTMLElement;
  preview: HTMLElement;
  hint: HTMLElement;
  expand: HTMLButtonElement;
  toggle: HTMLButtonElement;
  owner: () => string;
  translate: (source: string, args?: Array<string | number>) => string;
}

export interface CompactPasteController {
  /** Reconcile programmatic value changes, restored drafts and owner switches. */
  sync(): void;
  /** Explicitly reset after sending or restoring a draft, even if the value is unchanged. */
  reset(): void;
  dispose(): void;
}

const LONG_CHARACTERS = 500;
const LONG_LINES = 8;
const isLong = (value: string): boolean =>
  value.length >= LONG_CHARACTERS || (value.match(/\n/g)?.length ?? 0) >= LONG_LINES - 1;

export function installCompactPaste(options: CompactPasteOptions): CompactPasteController {
  const { input, card, summary, preview, hint, expand, toggle, owner, translate: t } = options;
  for (const button of [expand, toggle]) {
    button.type = 'button';
    button.setAttribute('aria-controls', input.id || (input.id = 'compact-paste-input'));
  }
  // Keep the card an accessible group, not a live status region that repeatedly
  // announces a potentially sensitive pasted preview.
  summary.setAttribute('aria-live', 'polite');
  let selectedOwner = owner();
  let snapshot = input.value;
  let collapsed = false;
  let generation = 0;
  let pending: ReturnType<typeof setTimeout> | undefined;
  const cancelPending = () => {
    generation++;
    if (pending !== undefined) clearTimeout(pending);
    pending = undefined;
  };
  const paint = () => {
    const long = isLong(input.value);
    card.hidden = !long || !collapsed;
    toggle.hidden = !long || collapsed;
    expand.hidden = !long || !collapsed;
    toggle.textContent = t('Compact long text');
    expand.textContent = t('Expand pasted text');
    summary.textContent = t('Long text · {0} characters · {1} lines', [input.value.length, input.value.split('\n').length]);
    preview.textContent = collapsed ? input.value.slice(0, 180) : '';
    hint.textContent = t('Full text is preserved and will be sent unchanged.');
    toggle.setAttribute('aria-expanded', String(!collapsed));
    expand.setAttribute('aria-expanded', String(!collapsed));
    input.setAttribute('aria-expanded', String(!collapsed));
    if (collapsed) {
      input.hidden = true;
    } else {
      input.hidden = false;
    }
  };
  const refresh = () => {
    const current = owner();
    if (current !== selectedOwner || input.value !== snapshot) {
      cancelPending();
      selectedOwner = current;
      snapshot = input.value;
      collapsed = false;
    }
    paint();
  };
  const onPaste = (event: ClipboardEvent) => {
    refresh();
    if (event.defaultPrevented || !event.clipboardData) return;
    const items = event.clipboardData.items;
    if (event.clipboardData.files.length || Array.from(items ?? []).some(item => item.kind === 'file')) return;
    const text = event.clipboardData.getData('text/plain');
    if (!text || !isLong(text)) return;
    const expectedOwner = selectedOwner;
    const oldValue = input.value;
    cancelPending();
    const ticket = generation;
    pending = setTimeout(() => {
      pending = undefined;
      if (generation !== ticket || owner() !== expectedOwner || input.value === oldValue) return;
      selectedOwner = expectedOwner;
      snapshot = input.value;
      collapsed = true;
      paint();
      if (input.ownerDocument.activeElement === input) expand.focus({ preventScroll: true });
    }, 0);
  };
  const onInput = () => {
    // The native input event follows paste before our zero-delay callback.
    // Leave that callback armed; owner checks still invalidate stale work.
    if (pending !== undefined) {
      if (owner() !== selectedOwner) refresh();
      return;
    }
    refresh();
  };
  const onCollapse = () => {
    refresh();
    if (!isLong(input.value)) return;
    cancelPending();
    collapsed = true;
    paint();
    expand.focus({ preventScroll: true });
  };
  const onExpand = () => {
    refresh();
    cancelPending();
    collapsed = false;
    paint();
    input.focus({ preventScroll: true });
  };
  input.addEventListener('paste', onPaste);
  input.addEventListener('input', onInput);
  expand.addEventListener('click', onExpand);
  toggle.addEventListener('click', onCollapse);
  paint();
  return {
    sync: refresh,
    reset: () => {
      cancelPending();
      selectedOwner = owner();
      snapshot = input.value;
      collapsed = false;
      paint();
    },
    dispose: () => {
      cancelPending();
      input.removeEventListener('paste', onPaste);
      input.removeEventListener('input', onInput);
      expand.removeEventListener('click', onExpand);
      toggle.removeEventListener('click', onCollapse);
      input.hidden = false;
      input.removeAttribute('aria-expanded');
      card.hidden = true;
      toggle.hidden = true;
    }
  };
}
