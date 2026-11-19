/**
 * What's New: the highlights of the version the app just updated to, once (#1172).
 *
 * The highlights are the release notes' own Highlights, shortened, and written in each release PR
 * next to the notes. Literal `t()` calls keep the catalog audit able to see each key, so every
 * language ships them like the rest of the interface. A version without an entry shows nothing.
 */
import { releaseNotesUrl, whatsNewAction } from '../shared/whats-new.js';
import { $, el, icon, run } from './dom.js';
import { t, ui } from './i18n.js';
import { primaryShortcut } from './shortcuts.js';

interface Highlight { icon: string; title: () => string; text: () => string }
interface Release { lead: () => string; highlights: Highlight[] }

const RELEASES: Readonly<Record<string, Release>> = {
  '2.1.62': {
    lead: () => t('Reliable first sends, redesigned Settings, smarter Skills, and safer recording storage.'),
    highlights: [
      { icon: 'i-check-circle', title: () => t('Cold first sends fixed'), text: () => t('Cold tabs wait for the plugin mention menu and retry safely instead of leaving the first message as a draft.') },
      { icon: 'i-gear', title: () => t('Clearer Settings and Review'), text: () => t('Redesigned Settings with search, recorded chat edits in Review, and one-click recording storage cleanup.') },
      { icon: 'i-skill', title: () => t('Better Skills management'), text: () => t('Toggle managed Skills on or off, open local Skill folders, and import larger GitHub Skills with optional token auth.') },
      { icon: 'i-lock', title: () => t('Your setup stays intact'), text: () => t('Themes, ECC Skills, dictation, and your existing conversations are preserved.') }
    ]
  },
  '2.1.61': {
    lead: () => t('Reliable model selection, literal Markdown, and safer projects.'),
    highlights: [
      { icon: 'i-lock', title: () => t('Projects and checks stay safe'), text: () => t('Unreadable project catalogs preserve identities, and desktop UI tests clean up after failures.') },
      { icon: 'i-retry', title: () => t('More dependable recovery'), text: () => t('Long chats recover better, and drafts left by a previous attempt are handled safely.') },
      { icon: 'i-file-text', title: () => t('Code stays code'), text: () => t('Markdown examples keep fenced code and chart widgets literal, even inside lists and tables.') },
      { icon: 'i-check-circle', title: () => t('Your setup stays intact'), text: () => t('Themes, ECC Skills, dictation, and your existing conversations are preserved.') }
    ]
  },
  '2.1.60': {
    lead: () => t('Conversations stay open when work continues.'),
    highlights: [
      { icon: 'i-lock', title: () => t('Protected resumed chats'), text: () => t('A Compact & Resume destination is never closed as an idle app-owned tab.') },
      { icon: 'i-retry', title: () => t('No stale browser state'), text: () => t('Recent tool activity and older navigation reports cannot replace newer work evidence.') },
      { icon: 'i-check-circle', title: () => t('Your setup stays intact'), text: () => t('Themes, ECC Skills, dictation, and your existing conversations are preserved.') }
    ]
  },
  '2.1.59': {
    lead: () => t('Queued messages can locate their chat again.'),
    highlights: [
      { icon: 'i-retry', title: () => t('Safe chat recovery'), text: () => t('A message held by an old failed response can reopen its exact chat to verify the native state.') },
      { icon: 'i-lock', title: () => t('No duplicate sends'), text: () => t('The original message remains unsent until ChatGPT confirms the previous response has ended.') },
      { icon: 'i-check-circle', title: () => t('Your setup stays intact'), text: () => t('Themes, ECC Skills, dictation, and your existing conversations are preserved.') }
    ]
  },
  '2.1.58': {
    lead: () => t('Extension repairs and reliable sends.'),
    highlights: [
      { icon: 'i-retry', title: () => t('Messages reach ChatGPT'), text: () => t('An outdated extension protocol now reports a clear fix instead of leaving messages sending.') },
      { icon: 'i-check-circle', title: () => t('Fresh recorder after updates'), text: () => t('Already-open ChatGPT tabs replace the older page helper when the extension updates.') },
      { icon: 'i-lock', title: () => t('Your setup stays intact'), text: () => t('Themes, ECC Skills, dictation, and your existing conversations are preserved.') }
    ]
  },
  '2.1.57': {
    lead: () => t('Reliable model selection, literal Markdown, and safer projects.'),
    highlights: [
      { icon: 'i-retry', title: () => t('Models stay on track'), text: () => t('Resumed chats retain your requested model, with clearer reasons when the picker fails.') },
      { icon: 'i-file-text', title: () => t('Code stays code'), text: () => t('Markdown examples keep fenced code and chart widgets literal, even inside lists and tables.') },
      { icon: 'i-lock', title: () => t('Projects and checks stay safe'), text: () => t('Unreadable project catalogs preserve identities, and desktop UI tests clean up after failures.') }
    ]
  },
  '2.1.56': {
    lead: () => t('Sharper themes, safer recovery, and the newest official Chat On Steroids updates.'),
    highlights: [
      { icon: 'i-palette', title: () => t('Nine themes, clearer text'), text: () => t('Rounded message boxes and the composer give letters room to breathe, even when zoomed in.') },
      { icon: 'i-search', title: () => t('Search and schedules'), text: () => t('Find messages across long conversations and manage scheduled messages more clearly.') },
      { icon: 'i-check-circle', title: () => t('Safer file changes'), text: () => t('More reliable remote saves, reopened answer exports, and resumed conversations.') },
      { icon: 'i-retry', title: () => t('Better model diagnostics'), text: () => t('Model-selection errors give more precise reasons without losing the first-send safeguards.') }
    ]
  },
  '2.1.55': {
    lead: () => t('Steps that need you, Telegram notifications, and safer long chats.'),
    highlights: [
      { icon: 'i-check-circle', title: () => t('Your answer, your choice'), text: () => t('When an automated step needs your input, it asks and waits.') },
      { icon: 'i-phone', title: () => t('Telegram notifications'), text: () => t('Receive optional chat notices through Telegram alongside ntfy.') },
      { icon: 'i-clock', title: () => t('Scheduled chats'), text: () => t('Manage schedules with better controls and clearer status.') },
      { icon: 'i-search', title: () => t('Reliable search'), text: () => t('Find messages across your full chat history with safer recovery.') }
    ]
  },
  '2.1.54': {
    lead: () => t('A smoother first send, more chats working together, and stronger recovery.'),
    highlights: [
      { icon: 'i-check-circle', title: () => t('First send fixed'), text: () => t('New and resumed chats wait for their model selection without losing the first message.') },
      { icon: 'i-agents', title: () => t('Chats working together'), text: () => t('Run more conversations at once with clearer waiting and Stop controls.') },
      { icon: 'i-palette', title: () => t('Your style in ChatGPT'), text: () => t('Use matching colors in the browser and extension when you choose.') },
      { icon: 'i-retry', title: () => t('More dependable recovery'), text: () => t('Long chats recover better, and drafts left by a previous attempt are handled safely.') }
    ]
  },
  '2.1.53': {
    lead: () => t('Move chats between projects, chats that keep going, and an extension that updates during long runs.'),
    highlights: [
      { icon: 'i-folder', title: () => t('Move chats between projects'), text: () => t('Drag a chat onto a project, or use Move to project in its menu. Undo puts it back.') },
      { icon: 'i-retry', title: () => t('Chats keep going'), text: () => t("When a chat's next step is not picked up, the app keeps trying, tells you, and offers Continue now.") },
      { icon: 'i-bolt', title: () => t('Big chats stay fast'), text: () => t('Very long chats no longer slow the app down.') },
      { icon: 'i-clock', title: () => t('Message times'), text: () => t('Turn on Show message times in Settings → General to see when each message was sent.') },
      { icon: 'i-lock', title: () => t('Your mouse stays yours'), text: () => t('Only chats this app can name use your screen, mouse and keyboard.') }
    ]
  },
  '2.1.52': {
    lead: () => t("A reviewer for Goal steps, a theme that follows your system, and a question before the mouse and keyboard."),
    highlights: [
      { icon: 'i-clock', title: () => t('Scheduled runs'), text: () => t('A chat can send itself a message every few hours, daily or weekly.') },
      { icon: 'i-check-circle', title: () => t('Goal step reviewer'), text: () => t("A second chat checks each Goal step's file changes before the next one.") },
      { icon: 'i-sun', title: () => t('Follows your system'), text: () => t('Light or dark as your computer is set, also when it switches.') },
      { icon: 'i-keyboard', title: () => t('Asks before taking over'), text: () => t('A small question asks before a chat uses your mouse and keyboard.') },
      { icon: 'i-git-branch', title: () => t('Commit from Review'), text: () => t('Commit the chosen files, then push and open a pull request.') }
    ]
  },
  '2.1.51': {
    lead: () => t('Phone notifications, a settings backup, keys kept from ChatGPT, and high contrast.'),
    highlights: [
      { icon: 'i-phone', title: () => t('Phone notifications'), text: () => t('Get a note on your phone when a chat needs you or a long chat finishes.') },
      { icon: 'i-export', title: () => t('Settings backup'), text: () => t('Move your settings to another computer; saved keys only if you choose.') },
      { icon: 'i-lock', title: () => t('Keys stay with you'), text: () => t('API keys and tokens in what tools return are hidden before ChatGPT sees them.') },
      { icon: 'i-palette', title: () => t('Easier to read'), text: () => t('High contrast, eight accent colors, line spacing and a more legible font.') }
    ]
  },
  '2.1.50': {
    lead: () => t('Chat groups, bookmarks, drafts that wait for you, and a better Review.'),
    highlights: [
      { icon: 'i-group', title: () => t('Chat groups'), text: () => t("Sort a project's chats into groups from its ⋯ menu.") },
      { icon: 'i-bookmark-fill', title: () => t('Bookmarks'), text: () => t("Bookmark an answer and jump back to it from the chat's header.") },
      { icon: 'i-pencil', title: () => t('Drafts that wait'), text: () => t('A pencil marks chats with an unsent message, and drafts come back after a restart.') },
      { icon: 'i-git-diff', title: () => t('A better Review'), text: () => t('Right-click an untracked file to add it, or its folder, to .gitignore.') }
    ]
  },
  '2.1.49': {
    lead: () => t('Pictures with /image, keyboard shortcuts, and a quicker message after Stop.'),
    highlights: [
      { icon: 'i-image', title: () => t('Ask for a picture'), text: () => t('Start a message with /image, and ChatGPT draws it with its own image tool.') },
      { icon: 'i-bolt', title: () => t('Keyboard shortcuts'), text: () => t('{0} starts a new chat, Ctrl+Tab moves between chats, and Esc twice stops an answer.', [primaryShortcut('N')]) },
      { icon: 'i-stop', title: () => t('Quicker after Stop'), text: () => t('A message you send right after Stop goes out at once.') },
      { icon: 'i-agents', title: () => t('Sub-agent chats tidy up'), text: () => t("With archiving on, a worker's chat is archived two minutes after its task is done.") }
    ]
  },
  '2.1.48': {
    lead: () => t('Bring back earlier messages, calmer answers, and long work that keeps going.'),
    highlights: [
      { icon: 'i-arrow-up', title: () => t('Bring back earlier messages'), text: () => t('Press Up in an empty message box to bring back what you sent in this chat.') },
      { icon: 'i-file-text', title: () => t('Answers that read calmly'), text: () => t('While ChatGPT writes, whole paragraphs fade in instead of the text jumping.') },
      { icon: 'i-retry', title: () => t('Long work keeps going'), text: () => t('A fresh turn now keeps every tool result and never runs a command twice.') },
      { icon: 'i-agents', title: () => t('Sub-agents start reliably'), text: () => t('Also on a slow computer, and with a second browser that is not updated yet.') }
    ]
  },
  '2.1.47': {
    lead: () => t('Edit your earlier messages, branch a chat, and sub-agents that start every time.'),
    highlights: [
      { icon: 'i-pencil', title: () => t('Edit your messages'), text: () => t('Change an earlier message and continue from it; what it replaces folds away, nothing is lost.') },
      { icon: 'i-git-branch', title: () => t('Branch in new chat'), text: () => t('Continue from any answer in a new chat, and keep the original chat exactly as it was.') },
      { icon: 'i-chat', title: () => t('Inbox sidebar'), text: () => t('Optional: all your chats together, active ones first. Under Appearance → Sidebar layout.') },
      { icon: 'i-agents', title: () => t('Sub-agents that start'), text: () => t('Reliable on a busy computer; one that starts late rejoins its run.') }
    ]
  },
  '2.1.46': {
    lead: () => t('Projects on a server, Skills and files anywhere in the composer, and a repair for Mac permissions.'),
    highlights: [
      { icon: 'i-terminal', title: () => t('Projects on a server'), text: () => t('Add a folder over SSH; ChatGPT reads, edits and runs commands there with your own SSH setup.') },
      { icon: 'i-skill', title: () => t('/ and @ anywhere'), text: () => t('Pick a Skill with / or a project file with @ at any point in a message.') },
      { icon: 'i-retry', title: () => t('Fresh turns for long work'), text: () => t('Long work continues in a fresh turn every 30 minutes, so it no longer breaks after about 40 minutes.') },
      { icon: 'i-check-circle', title: () => t('Approvals in the app'), text: () => t("Answer ChatGPT's tool approval cards with Deny or Allow once, right in the app.") },
      { icon: 'i-skill', title: () => t('Install all ECC Skills together'), text: () => t('Choose the 8-workflow pack or confirm the complete 33-Skill installation from one ECC card.') }
    ]
  },
  '2.1.44': {
    lead: () => t('ECC All Workflows now offers a complete one-click pack with your 25 verified ECC Skills.'),
    highlights: [
      { icon: 'i-skill', title: () => t('Install all ECC Skills together'), text: () => t('Choose the 8-workflow pack or confirm the complete 33-Skill installation from one ECC card.') },
      { icon: 'i-lock', title: () => t('Protect your custom Skills'), text: () => t('Existing Skills are preserved; hashes, conflicts and the 128-Skill limit are checked before installing.') }
    ]
  },
  '2.1.43': {
    lead: () => t('More ECC skills and clearer dictation options for CoS and ChatGPT.'),
    highlights: [
      { icon: 'i-skill', title: () => t('Expanded ECC skills'), text: () => t('Install additional source-pinned engineering skills with CoS permissions and safeguards.') },
      { icon: 'i-chat', title: () => t('Use ChatGPT microphone'), text: () => t('Open your signed-in ChatGPT chat and use its own microphone without CoS API billing.') },
      { icon: 'i-lock', title: () => t('Clear API quota errors'), text: () => t('Cloud transcription now distinguishes API credits, spending limits, and temporary rate limits.') }
    ]
  },
  '2.1.42': {
    lead: () => t('Cloud dictation safeguards and improved recovery after Windows sleep.'),
    highlights: [
      { icon: 'i-lock', title: () => t('Safer OpenAI audio'), text: () => t('Unexpected microphone stops no longer upload; the 45-second limit is disclosed.') },
      { icon: 'i-retry', title: () => t('Chats after sleep'), text: () => t('Working chats have 90 seconds to reconnect after Windows wakes.') },
      { icon: 'i-check-circle', title: () => t('More reliable updates and files'), text: () => t('Update downloads retry safely, image export works on more drives, and UTF-8 BOM is preserved.') }
    ]
  },
  '2.1.41': {
    lead: () => t('Microphone dictation, more reliable active turns, and nine immersive appearances.'),
    highlights: [
      { icon: 'i-chat', title: () => t('Speak your message'), text: () => t('Dictate editable text with the Windows microphone. Only Send submits it.') },
      { icon: 'i-lock', title: () => t('You control dictation'), text: () => t('Stop or cancel anytime; changing chats or drafts ends recognition.') },
      { icon: 'i-bolt', title: () => t('Send while ChatGPT works'), text: () => t('Direct messages reach the current answer even during tool calls.') },
      { icon: 'i-check-circle', title: () => t('Stops and reconnects'), text: () => t('Late tool results no longer undo Stop, and reconnecting chats wait for their route.') },
      { icon: 'i-sparkle', title: () => t('Nine immersive appearances'), text: () => t('Pick one of nine adjustable styles with live previews.') }
    ]
  },
  '2.1.40': {
    lead: () => t('Pick a look, then customize its colors below.'),
    highlights: [
      { icon: 'i-sparkle', title: () => t('Cyberpunk'), text: () => t('Neon nightlife') },
      { icon: 'i-gear', title: () => t('Gamer'), text: () => t('Arcade energy') },
      { icon: 'i-panel-right', title: () => t('Windows 95'), text: () => t('Pixel nostalgia') },
      { icon: 'i-sparkle', title: () => t('Futuristic'), text: () => t('Cool glass') },
      { icon: 'i-steps', title: () => t('Retro Terminal'), text: () => t('Green phosphor') }
    ]
  },
  '2.1.39': {
    lead: () => t('GPT-6 support, a timeline that reads like ChatGPT, and a clearer view of your sub-agents.'),
    highlights: [
      { icon: 'i-sparkle', title: () => t('Ready for GPT-6'), text: () => t('Pick GPT-6, GPT-5.6 or GPT-5.5 with Instant, Medium or High. Goal, Loop and Compact & Resume work on GPT-6.') },
      { icon: 'i-steps', title: () => t('A timeline in rounds'), text: () => t("Each turn reads in rounds like ChatGPT's own, with the model's notes between steps, a live status line and formulas.") },
      { icon: 'i-agents', title: () => t('A clearer sub-agent list'), text: () => t('Each worker is named for its job and shows its task, its state and its model.') },
      { icon: 'i-lock', title: () => t('Setup asks what ChatGPT may do'), text: () => t('The same permission switches as in Workspace, and Setup tells you when access is limited.') },
      { icon: 'i-panel-right', title: () => t('Panels in the title bar'), text: () => t('The panel buttons moved to the title bar, and the right panel now runs the full height of the window.') }
    ]
  },
  '2.1.35': {
    lead: () => t('ChatGPT Projects for your projects, workers in their own Git copy, and steadier long runs.'),
    highlights: [
      { icon: 'i-folder', title: () => t('Projects in ChatGPT'), text: () => t('New projects get their own ChatGPT Project, and their new chats open inside it.') },
      { icon: 'i-browser', title: () => t('Background chats in a tab group'), text: () => t('Background chats can stay in one collapsed tab group in your browser window instead of their own window.') },
      { icon: 'i-git-diff', title: () => t('Workers in their own Git copy'), text: () => t('When you turn it on, each new worker gets its own Git worktree and branch, away from your checkout.') },
      { icon: 'i-chat', title: () => t('Dictation on Windows'), text: () => t('The microphone button turns your speech into text in the message box, and you send it when you\'re ready.') },
      { icon: 'i-plug', title: () => t('Rename your plugins'), text: () => t('Chat On Steroids apps you rename in ChatGPT keep working.') }
    ]
  },
  '2.1.34': {
    lead: () => t('Goal on every plan, Compact & Resume in Projects, and a background window that stays.'),
    highlights: [
      { icon: 'i-target', title: () => t('Goal on every plan'), text: () => t('On plans without a model picker, such as Free, Goal and Loop follow-ups use the chat\'s current model instead of failing.') },
      { icon: 'i-steps', title: () => t('Compact & Resume in Projects'), text: () => t('Moving a chat inside a ChatGPT Project to a new chat now completes, and the new chat stays in that Project.') },
      { icon: 'i-browser', title: () => t('A background window that stays'), text: () => t('Background chats keep using the same window after the extension updates or reloads.') },
      { icon: 'i-plug', title: () => t('Clearer plugin hints'), text: () => t('When ChatGPT calls a tool its plugin doesn\'t have, the result names the plugin that has it.') },
      { icon: 'i-terminal', title: () => t('Fewer repeated commands'), text: () => t('When ChatGPT starts a command that is still running in that chat, the result points it to the running one.') }
    ]
  },
  '2.1.33': {
    lead: () => t('Reuse a saved summary, see why a message waits, and a background window that follows you.'),
    highlights: [
      { icon: 'i-steps', title: () => t('Reuse a saved summary'), text: () => t('If Compact & Resume stops after ChatGPT wrote its summary, open the new chat with that summary instead of starting over.') },
      { icon: 'i-clock', title: () => t('See why a message waits'), text: () => t('A queued message says when it is waiting for the browser extension or for a running tool call.') },
      { icon: 'i-browser', title: () => t('The background window follows you'), text: () => t('With Background chats on, the chat you select in the app is the one its background window shows.') },
      { icon: 'i-retry', title: () => t('Calmer when ChatGPT is busy'), text: () => t('When ChatGPT limits how fast history loads, recovery waits as long as ChatGPT asks instead of reloading again.') },
      { icon: 'i-bolt', title: () => t('Lighter on your computer'), text: () => t('Open ChatGPT chats use much less CPU while they wait.') }
    ]
  },
  '2.1.32': {
    lead: () => t('Messages that reach the running answer, the choices ChatGPT asks you about, and a Stop that sticks.'),
    highlights: [
      { icon: 'i-bolt', title: () => t('Messages reach the running answer'), text: () => t('Send directly puts your message into the running answer as a real ChatGPT message, even while a command runs, and the command keeps its result.') },
      { icon: 'i-check-circle', title: () => t("ChatGPT's choices in the timeline"), text: () => t('When ChatGPT asks you to pick an option, the timeline shows the question and its choices.') },
      { icon: 'i-ban', title: () => t('A Stop that sticks'), text: () => t('Stop ends the turn even when a late tool result reopens it, and the timeline says when it stopped.') },
      { icon: 'i-chart', title: () => t('A clearer Usage page'), text: () => t('Whole token counts, a lower bound for costs without a price, and the newest weeks of activity first.') },
      { icon: 'i-skill', title: () => t('Skills in your language'), text: () => t('The recommended skills describe themselves in the language of the app.') }
    ]
  },
  '2.1.31': {
    lead: () => t('GPT-6 support, a timeline that reads like ChatGPT, and a clearer view of your sub-agents.'),
    highlights: [
      { icon: 'i-sparkle', title: () => t('Ready for GPT-6'), text: () => t('Pick GPT-6, GPT-5.6 or GPT-5.5 with Instant, Medium or High. Goal, Loop and Compact & Resume work on GPT-6.') },
      { icon: 'i-steps', title: () => t('A timeline in rounds'), text: () => t("Each turn reads in rounds like ChatGPT's own, with the model's notes between steps, a live status line and formulas.") },
      { icon: 'i-agents', title: () => t('A clearer sub-agent list'), text: () => t('Each worker is named for its job and shows its task, its state and its model.') },
      { icon: 'i-lock', title: () => t('Setup asks what ChatGPT may do'), text: () => t('The same permission switches as in Workspace, and Setup tells you when access is limited.') },
      { icon: 'i-panel-right', title: () => t('Panels in the title bar'), text: () => t('The panel buttons moved to the title bar, and the right panel now runs the full height of the window.') }
    ]
  },
  '2.1.30': {
    lead: () => t('See what changed after each update, and long runs that stop and recover more calmly.'),
    highlights: [
      { icon: 'i-sparkle', title: () => t("What's new, after every update"), text: () => t('A short summary like this one shows once after each update, with a link to the full notes.') },
      { icon: 'i-retry', title: () => t('Clear stops for stuck messages'), text: () => t('If ChatGPT never picks up a queued message, the app tries three times, then tells you and keeps it queued.') },
      { icon: 'i-agents', title: () => t('Steadier sub-agents'), text: () => t('New worker tabs get more time on slow connections, and a worker no longer gets stuck behind its own unsent message.') },
      { icon: 'i-gear', title: () => t('Your settings stay put'), text: () => t("A settings file the app can't read no longer resets everything: the app reads it anyway or keeps a copy.") },
      { icon: 'i-loop', title: () => t('Recovery stays on'), text: () => t("When the app reuses a quiet chat's tab for a new chat, that chat keeps its automatic recovery.") }
    ]
  },
  '2.1.29': {
    lead: () => t('Pin your chats, search from anywhere, and know when ChatGPT is waiting for you.'),
    highlights: [
      { icon: 'i-pin', title: () => t('Pin chats'), text: () => t('Keep the chats you use most at the top of the sidebar.') },
      { icon: 'i-more', title: () => t('One menu for every chat'), text: () => t("Pin, rename, open or copy a chat's link from its ⋯ menu.") },
      { icon: 'i-search', title: () => t('Search from anywhere'), text: () => t('{0} finds any chat and opens it at the message that matched.', [primaryShortcut('K')]) },
      { icon: 'i-gear', title: () => t('Search your settings'), text: () => t('Type in Settings to find any setting on any page.') },
      { icon: 'i-lock', title: () => t('Know when ChatGPT is waiting'), text: () => t('When ChatGPT asks you to allow a tool, the chat tells you instead of standing still.') },
      { icon: 'i-plug', title: () => t('One connection control'), text: () => t('A small capsule in the sidebar shows the connection and tells you if it drops.') }
    ]
  }
};

export function hasHighlights(version: string): boolean {
  return Object.hasOwn(RELEASES, version);
}

/** Paints the dialog for one version; separate from showing it so a check can paint any entry. */
export function paintWhatsNew(version: string): boolean {
  const release = RELEASES[version];
  if (!release) return false;
  ui($('whatsNewVersion'), 'textContent', () => t('Version {0}', [version]));
  ui($('whatsNewLead'), 'textContent', release.lead);
  $('whatsNewList').replaceChildren(...release.highlights.map((item, index) => {
    const row = el('li', 'whats-new-item');
    // The rows arrive one after another, after the card and its tile.
    row.style.setProperty('--i', String(index));
    const badge = el('span', 'whats-new-icon');
    badge.append(icon(item.icon));
    const words = el('div', 'whats-new-words');
    words.append(el('b', '', item.title), el('span', '', item.text));
    row.append(badge, words);
    return row;
  }));
  $<HTMLButtonElement>('whatsNewNotes').dataset.version = version;
  return true;
}

/**
 * Centred in a window of odd width or height, the dialog starts half a pixel off the pixel grid
 * and every icon in it blurs and drifts by that half pixel. Its own size is whole pixels, so
 * whole-pixel margins keep it centred within half a pixel and crisp. Margins, not a transform:
 * a fractional transform rasterises the glyphs off the grid all the same.
 */
function snapToPixels(dialog: HTMLDialogElement): void {
  if (!dialog.open) return;
  const x = (window.innerWidth - dialog.offsetWidth) / 2;
  const y = (window.innerHeight - dialog.offsetHeight) / 2;
  dialog.style.margin = x < 0 || y < 0 ? '' : `${Math.floor(y)}px ${Math.ceil(x)}px ${Math.ceil(y)}px ${Math.floor(x)}px`;
}

let wired = false;
function wire(dialog: HTMLDialogElement): void {
  if (wired) return;
  wired = true;
  window.addEventListener('resize', () => snapToPixels(dialog));
  const close = (): void => {
    if (!dialog.open || dialog.classList.contains('is-closing')) return;
    dialog.classList.add('is-closing');
    const done = (): void => { dialog.classList.remove('is-closing'); if (dialog.open) dialog.close(); };
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) done();
    else { dialog.addEventListener('animationend', done, { once: true }); window.setTimeout(done, 280); }
  };
  $('whatsNewDone').addEventListener('click', close);
  $('whatsNewNotes').addEventListener('click', () => {
    const version = $<HTMLButtonElement>('whatsNewNotes').dataset.version;
    if (version) void run(window.api.openLink(releaseNotesUrl(version), { external: true }));
  });
  // Escape and a click on the backdrop dismiss it like the button does, with the same motion.
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('click', event => { if (event.target === dialog) close(); });
}

/**
 * Decides once per start: shows the dialog after a real update to a version with highlights and
 * records the version once it has been shown, so it never shows twice; any other version change is
 * recorded at once. A fresh install has already recorded
 * its version in the main process, before anything here runs.
 */
export function initWhatsNew(current: string | null, lastSeen: string | undefined): void {
  if (!current) return;
  const action = whatsNewAction(current, lastSeen, hasHighlights);
  if (action === 'none') return;
  if (action !== 'show' || !paintWhatsNew(current)) { void run(window.api.markWhatsNewSeen()); return; }
  const dialog = $<HTMLDialogElement>('whatsNewDialog');
  wire(dialog);
  // After the window has painted its first state, so the dialog opens over a settled app. Another
  // open dialog wins; the version is recorded only once this one has really been shown.
  window.setTimeout(() => {
    if (dialog.open || document.querySelector('dialog[open]')) return;
    dialog.showModal();
    snapToPixels(dialog);
    // Enter answers it at once; the focus ring appears only once the keyboard is used.
    $('whatsNewDone').focus({ focusVisible: false } as FocusOptions);
    void run(window.api.markWhatsNewSeen());
  }, 600);
}
