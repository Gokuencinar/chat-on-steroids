/** One browser startup owner for explicit work and durable recovery. */
import { bridgeStatus, browserWakeConnected, incompatibleExtensionProtocol } from './bridge.js';
import { BRIDGE_PROTOCOL } from './version.js';
import { isPreferredBrowserRunning, openInPreferredBrowser } from './browser.js';
import { getConfig } from './config.js';

let waking: { lastSeenAt: number | null; selected: string; work: Promise<void>; failed: boolean; finished: boolean } | null = null;
/** A paired wake socket alone does not mean its HTTP protocol can deliver
 * messages. Chrome may retain an old MV3 worker after the manifest updates. */
function incompatibleWorkerError(): Error | null {
  const stale = incompatibleExtensionProtocol();
  const reload = getConfig().ui.chatBrowser === 'firefox'
    ? 'Check for Updates for the Chat On Steroids add-on in about:addons, then refresh the ChatGPT tab and retry this queued message.'
    : 'Use Reload on the Chat On Steroids card in chrome://extensions, then refresh the ChatGPT tab and retry this queued message.';
  return stale === null ? null : new Error(
    `The browser extension still uses bridge protocol ${stale}, while CoS requires ${BRIDGE_PROTOCOL}. ` +
    reload
  );
}
/** One browser startup per absence episode, shared by authored sends, discovery and owed recovery. */
export async function wakeBrowserUrl(url: string, retry = false, backgroundStartup = false,
  authority?: { current(): boolean | Promise<boolean> }): Promise<void> {
  if (authority && !await authority.current()) return;
  const browser = await bridgeStatus();
  if (browserWakeConnected()) {
    const stale = incompatibleWorkerError();
    if (stale) throw stale;
    waking = null; return;
  }
  const selected = getConfig().ui.chatBrowser ?? 'chrome';
  // The companion can be missing because its protocol is incompatible or MV3 is
  // suspended. Only process absence permits an OS launch; forwarding a URL to
  // an existing Chrome process can activate it even with minimized startup flags.
  const prior = waking;
  const absent = await isPreferredBrowserRunning() === false;
  // The process query yields. Off, a collected reply or a new navigation can revoke
  // the exact recovery meanwhile; a missing socket alone never proves Chrome exited.
  if (authority && !await authority.current()) return;
  // Both the process probe and durable recovery validation may yield.
  if (selected !== (getConfig().ui.chatBrowser ?? 'chrome')) return;
  if (browserWakeConnected()) {
    const stale = incompatibleWorkerError();
    if (stale) throw stale;
    waking = null; return;
  }
  if (!absent) {
    const stale = incompatibleWorkerError();
    if (stale) throw stale;
    return;
  }
  if (retry && waking === prior && (waking?.failed || waking?.finished)) waking = null;
  // Until the extension registers, another explicit send belongs to the same startup.
  // A changed browser choice starts a distinct attempt without adopting the old family.
  if (waking?.lastSeenAt === browser.lastSeenAt && waking.selected === selected) return waking.work;
  const work = (async () => {
    await (backgroundStartup ? openInPreferredBrowser(url, { backgroundStartup: true }) : openInPreferredBrowser(url));
  })();
  const attempt = { lastSeenAt: browser.lastSeenAt, selected, work, failed: false, finished: false };
  waking = attempt;
  try { await work; } catch (error) { attempt.failed = true; throw error; } finally { attempt.finished = true; }
}
export function resetBrowserStartupForTests(): void { waking = null; }
