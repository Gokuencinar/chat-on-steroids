import { ACCENT_PRESETS, defaultAppearance, effectivePalette, mixColor, paletteTokens, presetAppearance, resolveTheme, type AppearancePreset, type AppearanceSettings, type AppearanceTheme, type ThemeChoice } from '../shared/appearance.js';
import type { UiPrefs } from '../shared/types.js';
import { $ } from './dom.js';
import { currentLanguage, onLanguageChange, t, ui, uiText } from './i18n.js';

const FONT_FAMILIES = {
  system: '', sans: 'Arial, Helvetica, sans-serif',
  serif: 'Georgia, "Times New Roman", serif', mono: '"Cascadia Mono", Consolas, monospace',
  legible: '"CoS Atkinson Hyperlegible Next", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif'
};
/** Preset names as the swatches say them: the project colors' names where the hue is the same. */
const PRESET_NAMES: Record<typeof ACCENT_PRESETS[number]['id'], () => string> = {
  blue: () => t('Blue'), teal: () => t('Teal'), green: () => t('Green'), amber: () => t('Amber'),
  orange: () => t('Orange'), red: () => t('Red'), rose: () => t('Rose'), purple: () => t('Purple')
};
/** Controls that only shape the chosen palette; high contrast draws its own page, so they wait. */
const PALETTE_ONLY = ['appearance-background', 'appearance-background-hex', 'appearance-sidebar', 'appearance-sidebar-hex', 'appearanceContrast', 'appearanceTranslucent'];
const appearanceListeners = new Set<() => void>();
/** The theme and settings the listeners were last told about. */
let toldAppearance = '';
/** Canvas/terminal renderers must refresh after the CSS palette has been applied. */
export function onAppearanceChanged(listener: () => void): () => void {
  appearanceListeners.add(listener);
  return () => { appearanceListeners.delete(listener); };
}
function tokens(element: HTMLElement, values: Record<string, string>): void {
  for (const [key, value] of Object.entries(values)) if (element.style.getPropertyValue(key) !== value) element.style.setProperty(key, value);
}

export function applyAppearance(theme: AppearanceTheme, settings?: AppearanceSettings): void {
  const value = settings ?? defaultAppearance(), palette = effectivePalette(value, theme), root = document.documentElement;
  const high = value.highContrast === true;
  root.dataset.theme = theme;
  root.dataset.appearanceStyle = value.style ?? 'classic';
  root.dataset.highContrast = String(high);
  root.dataset.translucentSidebar = String(value.translucentSidebar);
  tokens(root, paletteTokens(palette.background, palette.accent, palette.contrast, high));
  root.style.setProperty('--text-scale', String(value.fontSize / 14));
  root.style.setProperty('--line-spacing', String(value.lineSpacing / 100));
  if (value.font === 'system') root.style.removeProperty('--ui-font');
  else root.style.setProperty('--ui-font', FONT_FAMILIES[value.font]);
  root.style.setProperty('--sidebar-color', palette.sidebar);
  // Glass is composed inside the window: a colored backdrop and translucent layer.
  // No native transparent window, desktop capture, or platform permission is needed.
  const sidebarBackground = value.translucentSidebar && !high ? mixColor(palette.sidebar, palette.background, .13) : palette.sidebar;
  for (const element of document.querySelectorAll<HTMLElement>('.sidebar, .app-topbar, .appearance-preview-sidebar, .connection-popover')) {
    tokens(element, paletteTokens(sidebarBackground, palette.accent, palette.contrast, high));
  }
  // Every state push applies the appearance again. The listeners re-theme terminals, which makes
  // xterm measure every character again, so they hear only of a real change (idle CPU, 2026-10-27).
  const told = JSON.stringify([theme, value]);
  if (told === toldAppearance) return;
  toldAppearance = told;
  for (const listener of appearanceListeners) listener();
}

/** A visual preset must never change the independently chosen sidebar layout. */
export function appearanceWithPreset(style: AppearancePreset, current: AppearanceSettings): AppearanceSettings {
  return { ...presetAppearance(style), sidebarLayout: current.sidebarLayout };
}

/** Only the in-progress form edit is local; the existing Settings queue owns persistence. */
export function initAppearance(save: (patch: { theme?: ThemeChoice; appearance?: AppearanceSettings }) => void): { apply(ui: UiPrefs): void } {
  const panel = $('appearancePanel');
  /** The saved choice, and the theme shown for it: System (#1914) shows the operating system's. */
  let choice: ThemeChoice = 'dark';
  let theme: AppearanceTheme = 'dark';
  const systemScheme = (): MediaQueryList | null => window.matchMedia?.('(prefers-color-scheme: dark)') ?? null;
  // Watched from the first time System is shown; a switch of the system then repaints at once.
  let watchingSystem = false;
  function watchSystem(): void {
    const scheme = systemScheme();
    if (watchingSystem || !scheme) return;
    watchingSystem = true;
    scheme.addEventListener('change', () => { if (choice === 'system' && !editing) paint(); });
  }
  let current = defaultAppearance();
  let editing = false;
  const presets: { id: AppearancePreset; title: () => string; detail: () => string }[] = [
    { id: 'classic', title: () => t('Classic'), detail: () => t('Balanced default') },
    { id: 'cyberpunk', title: () => t('Cyberpunk'), detail: () => t('Neon nightlife') },
    { id: 'gamer', title: () => t('Gamer'), detail: () => t('Arcade energy') },
    { id: 'futuristic', title: () => t('Futuristic'), detail: () => t('Cool glass') },
    { id: 'win95', title: () => t('Windows 95'), detail: () => t('Pixel nostalgia') },
    { id: 'terminal', title: () => t('Retro Terminal'), detail: () => t('Green phosphor') },
    { id: 'synthwave', title: () => t('Synthwave'), detail: () => t('Purple sunset') },
    { id: 'midnight', title: () => t('Midnight OLED'), detail: () => t('Pure black') },
    { id: 'solar', title: () => t('Solar'), detail: () => t('Warm daylight') }
  ];
  const presetGrid = $('appearancePresets');
  for (const { id, title, detail } of presets) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'appearance-preset';
    button.dataset.preset = id;
    const sample = presetAppearance(id)[id === 'win95' || id === 'solar' ? 'light' : 'dark'];
    button.style.setProperty('--preset-page', sample.background);
    button.style.setProperty('--preset-side', sample.sidebar);
    button.style.setProperty('--preset-accent', sample.accent);
    const thumbnail = document.createElement('span');
    thumbnail.className = 'appearance-preset-thumbnail';
    thumbnail.setAttribute('aria-hidden', 'true');
    for (const part of ['sidebar', 'topbar', 'card', 'accent'] as const) {
      const section = document.createElement('span');
      section.className = `appearance-preset-${part}`;
      thumbnail.append(section);
    }
    const caption = document.createElement('span');
    caption.className = 'appearance-preset-caption';
    const name = document.createElement('strong');
    name.append(uiText(title));
    const description = document.createElement('span');
    description.append(uiText(detail));
    caption.append(name, description);
    button.append(thumbnail, caption);
    presetGrid.append(button);
  }
  presetGrid.addEventListener('click', event => {
    const target = event.target;
    const button = target instanceof Element ? target.closest<HTMLButtonElement>('button[data-preset]') : null;
    if (!button) return;
    const id = button.dataset.preset as AppearancePreset;
    editing = false;
    current = appearanceWithPreset(id, current);
    choice = id === 'win95' || id === 'solar' ? 'light' : 'dark';
    paint();
    save({ theme: choice, appearance: current });
  });
  const colorKeys = ['accent', 'background', 'sidebar'] as const;
  const accentPresets = $('appearanceAccentPresets');
  for (const preset of ACCENT_PRESETS) {
    const swatch = document.createElement('button');
    swatch.type = 'button';
    swatch.className = 'appearance-swatch';
    swatch.dataset.preset = preset.id;
    swatch.setAttribute('role', 'radio');
    ui(swatch, 'aria-label', PRESET_NAMES[preset.id]);
    ui(swatch, 'title', PRESET_NAMES[preset.id]);
    swatch.addEventListener('click', () => {
      editing = false;
      current = { ...current, light: { ...current.light, accent: preset.light }, dark: { ...current.dark, accent: preset.dark } };
      paint(); save({ appearance: current });
    });
    accentPresets.append(swatch);
  }
  // One stop in the tab order, arrows move between the eight, as in any radio group.
  accentPresets.addEventListener('keydown', event => {
    const step = event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    const swatches = [...accentPresets.querySelectorAll<HTMLButtonElement>('.appearance-swatch')];
    const at = swatches.indexOf(document.activeElement as HTMLButtonElement);
    if (at < 0) return;
    event.preventDefault();
    const next = swatches[(at + step + swatches.length) % swatches.length]!;
    next.click();
    next.focus();
  });
  /** Shown and spoken alike: the slider's value is 140, a screen reader reads "1.4×". The decimal mark follows the app language, so it is a number format and not a catalog string. */
  function paintSpacing(): void {
    const spacing = `${new Intl.NumberFormat(currentLanguage(), { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(current.lineSpacing / 100)}×`;
    $('appearanceLineSpacingValue').textContent = spacing;
    $('appearanceLineSpacing').setAttribute('aria-valuetext', spacing);
  }
  function paint(): void {
    if (choice === 'system') watchSystem();
    theme = resolveTheme(choice, systemScheme()?.matches === true);
    applyAppearance(theme, current);
    for (const button of presetGrid.querySelectorAll<HTMLButtonElement>('button[data-preset]')) {
      button.setAttribute('aria-pressed', String(button.dataset.preset === (current.style ?? 'classic')));
    }
    $<HTMLSelectElement>('appearanceTheme').value = choice;
    $<HTMLSelectElement>('appearanceFont').value = current.font;
    for (const option of panel.querySelectorAll<HTMLInputElement>('input[name="appearanceSidebarLayout"]')) option.checked = option.value === current.sidebarLayout;
    $<HTMLInputElement>('appearanceSize').value = String(current.fontSize);
    $('appearanceSizeValue').textContent = `${current.fontSize} px`;
    $<HTMLInputElement>('appearanceLineSpacing').value = String(current.lineSpacing);
    paintSpacing();
    $<HTMLInputElement>('appearanceContrast').value = String(current[theme].contrast);
    $('appearanceContrastValue').textContent = String(current[theme].contrast);
    $<HTMLInputElement>('appearanceTranslucent').checked = current.translucentSidebar;
    const high = current.highContrast === true;
    $<HTMLInputElement>('appearanceHighContrast').checked = high;
    for (const id of PALETTE_ONLY) $<HTMLInputElement>(id).disabled = high;
    for (const swatch of accentPresets.querySelectorAll<HTMLButtonElement>('.appearance-swatch')) {
      const preset = ACCENT_PRESETS.find(entry => entry.id === swatch.dataset.preset)!;
      swatch.style.setProperty('--swatch', preset[theme]);
      // A preset is its pair: checked only while both themes' accents are exactly its two shades.
      const matches = (entry: typeof preset) => current.light.accent === entry.light && current.dark.accent === entry.dark;
      const checked = matches(preset);
      swatch.setAttribute('aria-checked', String(checked));
      swatch.tabIndex = checked || (!ACCENT_PRESETS.some(matches) && preset === ACCENT_PRESETS[0]) ? 0 : -1;
    }
    for (const key of colorKeys) {
      const color = current[theme][key];
      panel.querySelector<HTMLInputElement>(`[data-color="${key}"]`)!.value = color;
      const hex = panel.querySelector<HTMLInputElement>(`[data-hex="${key}"]`)!;
      if (document.activeElement !== hex) hex.value = color.toUpperCase();
    }
  }
  function update(control: HTMLInputElement | HTMLSelectElement): boolean {
    if (control.dataset.color || control.dataset.hex) {
      const key = (control.dataset.color ?? control.dataset.hex) as typeof colorKeys[number];
      const value = control.value.trim();
      if (!/^#[\da-fA-F]{6}$/.test(value)) {
        control.setAttribute('aria-invalid', 'true');
        return false;
      }
      control.removeAttribute('aria-invalid');
      current = { ...current, [theme]: { ...current[theme], [key]: value.toLowerCase() } };
      // Keep the hex text in sync with native picker gestures too.
      if (control.dataset.color) panel.querySelector<HTMLInputElement>(`[data-hex="${key}"]`)!.value = value.toUpperCase();
    } else if (control.id === 'appearanceSize') current = { ...current, fontSize: Number(control.value) };
    else if (control.id === 'appearanceLineSpacing') current = { ...current, lineSpacing: Number(control.value) };
    else if (control.id === 'appearanceContrast') current = { ...current, [theme]: { ...current[theme], contrast: Number(control.value) } };
    else if (control.id === 'appearanceFont') current = { ...current, font: control.value as AppearanceSettings['font'] };
    else if (control.name === 'appearanceSidebarLayout' && (control as HTMLInputElement).checked) current = { ...current, sidebarLayout: control.value as AppearanceSettings['sidebarLayout'] };
    else if (control.id === 'appearanceTranslucent') current = { ...current, translucentSidebar: (control as HTMLInputElement).checked };
    else if (control.id === 'appearanceHighContrast') current = { ...current, highContrast: (control as HTMLInputElement).checked };
    else return false;
    paint();
    return true;
  }
  panel.addEventListener('input', event => {
    const control = event.target;
    if (!(control instanceof HTMLInputElement) || !control.id.startsWith('appearance')) return;
    editing = true;
    update(control);
  });
  panel.addEventListener('change', event => {
    const control = event.target;
    if (!(control instanceof HTMLInputElement || control instanceof HTMLSelectElement) || !control.id.startsWith('appearance')) return;
    editing = false;
    if (control.id === 'appearanceTheme') {
      choice = control.value as ThemeChoice;
      paint(); save({ theme: choice });
    } else if (update(control)) save({ appearance: current });
    else {
      // Incomplete hex input never becomes CSS or durable config. Restore the last valid value.
      control.removeAttribute('aria-invalid');
      // A system switch that waited for this edit shows now (CodeRabbit on #1917), so the field below
      // gets the color of the theme that is shown.
      if (choice === 'system') paint();
      if (control.dataset.hex) control.value = current[theme][control.dataset.hex as typeof colorKeys[number]].toUpperCase();
    }
  });
  onLanguageChange(paintSpacing);
  $('appearanceReset').addEventListener('click', () => {
    // Colors and typography only: the sidebar keeps the layout the person chose.
    editing = false; current = { ...defaultAppearance(), sidebarLayout: current.sidebarLayout }; paint(); save({ appearance: current });
  });
  return { apply(ui) {
    if (editing) return;
    choice = ui.theme; current = ui.appearance ?? defaultAppearance(); paint();
  } };
}
