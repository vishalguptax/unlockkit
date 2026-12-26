/**
 * Class selectors, so resets such as Tailwind's do not flatten the screens. No `color-scheme` here:
 * the screens must follow the page, which can differ from the system.
 */
export const css = `
.uk-screen, .uk-dialog {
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
  letter-spacing: normal;
  text-transform: none;
  overflow-wrap: anywhere;
}
@supports not (color: light-dark(#000, #fff)) {
  .uk-screen, .uk-dialog {
    --_bg: var(--uk-bg, #fff);
    --_fg: var(--uk-fg, #17181c);
    --_muted: var(--uk-muted, #5b5e68);
    --_accent: var(--uk-accent, #17181c);
    --_accent-fg: var(--uk-accent-fg, #fff);
  }
}
@supports (color: color(from red xyz-d65 x y z)) {
  .uk-screen, .uk-dialog {
    --_light: clamp(0, (0.179 - y) * 1000, 1);
    --_accent-fg: var(--uk-accent-fg, color(from var(--_accent) xyz-d65
      calc(var(--_light) * 0.9505) var(--_light) calc(var(--_light) * 1.089)));
  }
}
.uk-screen {
  display: grid;
  justify-items: center;
  align-items: start;
  min-block-size: 14rem;
  padding: 1.5rem;
  border-radius: var(--_radius);
  text-align: center;
}
/* Another library's open dialog can switch the mouse off for the whole body. */
.uk-page, .uk-dialog { pointer-events: auto; }
.uk-page {
  position: fixed;
  inset: 0;
  inline-size: 100%;
  block-size: 100%;
  max-inline-size: none;
  max-block-size: none;
  margin: 0;
  padding: 0;
  border: 0;
  overflow: auto;
}
.uk-page > .uk-screen { min-block-size: 100%; padding-block-start: max(1.5rem, 30vh); border-radius: 0; }
.uk-panel { max-inline-size: 22rem; }
.uk-title, .uk-hint, .uk-status { letter-spacing: inherit; text-transform: inherit; }
.uk-title { margin: 0; color: inherit; font: inherit; font-size: 1.25rem; font-weight: 600; line-height: 1.3; }
.uk-title:focus { outline: none; }
.uk-hint { margin: 0.5rem 0 1.25rem; color: var(--_muted); font: inherit; }
.uk-status { margin: 0.75rem 0 0; min-block-size: 1.5em; color: var(--_muted); font: inherit; }
.uk-button[hidden] + .uk-status:empty { margin: 0; min-block-size: 0; }
.uk-button {
  inline-size: auto;
  min-block-size: 2.75rem;
  margin: 0;
  padding: 0.5rem 1.25rem;
  border: 1px solid var(--_accent);
  border-radius: calc(var(--_radius) * 0.75);
  background: var(--_accent);
  color: var(--_accent-fg);
  font: inherit;
  font-weight: 600;
  letter-spacing: inherit;
  text-transform: inherit;
  cursor: pointer;
}
.uk-button:hover { box-shadow: 0 0 0 1px var(--_accent); }
.uk-button[data-quiet] { border-color: transparent; background: transparent; color: var(--_fg); }
.uk-button[data-quiet]:hover { box-shadow: none; text-decoration: underline; }
.uk-button:focus-visible { outline: 3px solid var(--_fg); outline-offset: 3px; }
.uk-button[aria-disabled="true"] { opacity: 0.6; box-shadow: none; cursor: default; }
.uk-button[hidden], .uk-hint:empty { display: none; }
.uk-dialog {
  max-inline-size: min(24rem, calc(100vw - 2rem));
  margin: auto;
  padding: 1.5rem;
  border: 0;
  border-radius: var(--_radius);
  box-shadow: 0 1rem 3rem rgb(0 0 0 / 0.3);
}
.uk-dialog::backdrop { background: rgb(0 0 0 / 0.5); }
.uk-actions { display: flex; flex-wrap: wrap; justify-content: end; gap: 0.75rem; }
@media (prefers-reduced-motion: no-preference) {
  .uk-button { transition: opacity 120ms ease-out, box-shadow 120ms ease-out; }
}
@media (forced-colors: active) {
  .uk-dialog, .uk-button { border: 1px solid; }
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
  // First in the list, so the app's own adopted sheets win.
  document.adoptedStyleSheets = [sheet, ...document.adoptedStyleSheets];
}
