import { cases, frameworks } from "./content.js";

const sample = document.querySelector("#sample");
const chosen = { example: 0, framework: 0 };
const OURS = /(\*lock|useConfirm|injectConfirm|provideLock|LockConfig|\bLock\b|\bconfirm\b)/;

function addButtons(selector, name, contents) {
  const buttons = contents.map((content, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.append(...content);
    button.addEventListener("click", () => {
      chosen[name] = index;
      render();
    });
    return button;
  });
  document.querySelector(selector).append(...buttons);
  return buttons;
}

function element(tag, text) {
  return Object.assign(document.createElement(tag), { textContent: text });
}

const buttons = {
  example: addButtons(
    "#cases",
    "example",
    cases.map(({ title, text }) => [element("b", title), element("span", text)]),
  ),
  framework: addButtons(
    "#frameworks",
    "framework",
    frameworks.map((name) => [name]),
  ),
};

function render() {
  for (const [name, group] of Object.entries(buttons)) {
    for (const [index, button] of group.entries())
      button.ariaPressed = String(index === chosen[name]);
  }
  document.querySelector("#picker").dataset.case = String(chosen.example);
  // Splitting on a group keeps the matches, so every second part is one of our names.
  const parts = cases[chosen.example].code[chosen.framework].split(OURS);
  sample.replaceChildren(...parts.map((part, index) => (index % 2 ? element("mark", part) : part)));
}
render();

const copy = document.querySelector("#copy");
const label = copy.querySelector("span");
copy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(copy.querySelector("code").textContent);
    label.textContent = "Copied";
  } catch {
    label.textContent = "Not copied";
  }
  setTimeout(() => {
    label.textContent = "Copy";
  }, 1600);
});
