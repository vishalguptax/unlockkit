import { render } from "svelte/server";
import { expect, test, vi } from "vitest";
import App from "./test/ServerApp.svelte";

test.each(["required", "optional"] as const)(
  "the server never renders content with %s setup",
  (setup) => {
    const warn = vi.spyOn(console, "warn");
    const error = vi.spyOn(console, "error");
    const onContent = vi.fn();

    const { body } = render(App, { props: { setup, onContent } });

    const html = body.replace(/<!--.*?-->/g, "").replace(/\s+</g, "<");
    const placeholder = '<div inert=""></div><div aria-busy="true"></div>';
    expect(html).toBe(`<i>pending</i>${placeholder}${placeholder}`);
    expect(onContent).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  },
);
