import { expect, test, vi } from "vitest";
import { defineComponent, h } from "vue";
import { renderToString } from "vue/server-renderer";
import { Lock, LockConfig, useLock } from "./index.ts";

test.each(["required", "optional"] as const)(
  "the server never renders content with %s setup",
  async (setup) => {
    const error = vi.spyOn(console, "error");
    const warn = vi.spyOn(console, "warn");
    const content = vi.fn(() => h("p", "secret"));
    const Status = defineComponent(() => {
      const { status, isLocked } = useLock();
      return () => h("i", `${status.value} ${isLocked.value}`);
    });

    const html = await renderToString(
      h(
        LockConfig,
        { accountId: "a", setup },
        {
          default: () => [
            h(Status),
            h(Lock, null, { default: content }),
            h(Lock, { keepMounted: true }, { default: content, screen: content }),
          ],
        },
      ),
    );

    expect(html.replaceAll(/<!--.*?-->/g, "")).toBe(
      '<i>pending true</i><div aria-busy="true"></div><div aria-busy="true"></div>',
    );
    expect(content).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  },
);
