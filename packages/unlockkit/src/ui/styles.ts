export const css = `
:where(.uk-screen, .uk-dialog) {
  color-scheme: light dark;
  --_bg: var(--uk-bg, light-dark(#fff, #17181c));
  --_fg: var(--uk-fg, light-dark(#17181c, #f4f4f6));
  --_muted: var(--uk-muted, light-dark(#5b5e68, #a9acb8));
  --_accent: var(--uk-accent, light-dark(#17181c, #f4f4f6));
  --_accent-fg: var(--uk-accent-fg, light-dark(#fff, #17181c));
  --_radius: var(--uk-radius, 12px);
  box-sizing: border-box;
  background: var(--_bg);
  color: var(--_fg);
  font: 400 1rem/1.5 var(--uk-font, system-ui, sans-serif);
}
@supports not (color: light-dark(#000, #fff)) {
  :where(.uk-screen, .uk-dialog) {
    --_bg: var(--uk-bg, #fff);
    --_fg: var(--uk-fg, #17181c);
    --_muted: var(--uk-muted, #5b5e68);
    --_accent: var(--uk-accent, #17181c);
    --_accent-fg: var(--uk-accent-fg, #fff);
  }
  @media (prefers-color-scheme: dark) {
    :where(.uk-screen, .uk-dialog) {
      --_bg: var(--uk-bg, #17181c);
      --_fg: var(--uk-fg, #f4f4f6);
      --_muted: var(--uk-muted, #a9acb8);
      --_accent: var(--uk-accent, #f4f4f6);
      --_accent-fg: var(--uk-accent-fg, #17181c);
    }
  }
}
:where(.uk-screen) {
  display: grid;
  place-items: center;
  min-block-size: 14rem;
  padding: 1.5rem;
  border-radius: var(--_radius);
  text-align: center;
}
:where(.uk-screen[data-page]) {
  position: fixed;
  inset: 0;
  z-index: 2147483000;
  overflow: auto;
  border-radius: 0;
}
:where(.uk-panel) { max-inline-size: 22rem; }
:where(.uk-title) { margin: 0; font-size: 1.25rem; font-weight: 600; line-height: 1.3; }
:where(.uk-title:focus) { outline: none; }
:where(.uk-hint) { margin: 0.5rem 0 1.25rem; color: var(--_muted); }
:where(.uk-status) { margin: 0.75rem 0 0; min-block-size: 1.5em; color: var(--_muted); }
:where(.uk-button) {
  min-block-size: 2.75rem;
  padding: 0.5rem 1.25rem;
  border: 1px solid var(--_accent);
  border-radius: calc(var(--_radius) * 0.75);
  background: var(--_accent);
  color: var(--_accent-fg);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
:where(.uk-button[data-quiet]) { border-color: transparent; background: transparent; color: var(--_fg); }
:where(.uk-button[data-quiet]:hover) { text-decoration: underline; }
:where(.uk-button:focus-visible) { outline: 3px solid var(--_accent); outline-offset: 3px; }
:where(.uk-button[aria-disabled="true"]) { opacity: 0.6; cursor: default; }
:where(.uk-button[hidden]) { display: none; }
:where(.uk-dialog) {
  max-inline-size: min(24rem, calc(100vw - 2rem));
  padding: 1.5rem;
  border: 0;
  border-radius: var(--_radius);
  box-shadow: 0 1rem 3rem rgb(0 0 0 / 0.3);
}
:where(.uk-dialog)::backdrop { background: rgb(0 0 0 / 0.5); }
:where(.uk-actions) { display: flex; flex-wrap: wrap; justify-content: end; gap: 0.5rem; }
@media (prefers-reduced-motion: no-preference) {
  :where(.uk-button) { transition: opacity 120ms ease-out; }
}
@media (forced-colors: active) {
  :where(.uk-dialog, .uk-button) { border: 1px solid; }
}
`;

const styled = new WeakSet<Document>();

/** A constructable stylesheet, because a strict `style-src` blocks `<style>` elements. */
export function addStyles(document: Document): void {
  const { defaultView } = document;
  if (styled.has(document) || !defaultView) return;
  styled.add(document);
  const sheet = new defaultView.CSSStyleSheet();
  sheet.replaceSync(css);
  // First in the list, so the app's own sheets win.
  document.adoptedStyleSheets = [sheet, ...document.adoptedStyleSheets];
}
