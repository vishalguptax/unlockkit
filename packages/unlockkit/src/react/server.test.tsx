import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import { Lock, LockConfig, useLock } from "./index.tsx";

test.each(["required", "optional"] as const)(
  "the server never renders content with %s setup",
  (setup) => {
    const error = vi.spyOn(console, "error");
    const Content = vi.fn(() => <p>secret</p>);
    const Status = () => <i>{useLock().status}</i>;

    const html = renderToString(
      <LockConfig accountId="a" setup={setup}>
        <Status />
        <Lock>
          <Content />
        </Lock>
        <Lock keepMounted>
          <Content />
        </Lock>
      </LockConfig>,
    );

    expect(html).toBe('<i>pending</i><div aria-busy="true"></div><div aria-busy="true"></div>');
    expect(Content).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  },
);
