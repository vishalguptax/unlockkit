import { StrictMode, useEffect } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { type AppSpec, describeAdapter, type MountApp } from "../../test/adapter-behaviour.ts";
import type { LockStatus } from "../core/engine.ts";
import { Lock, LockConfig, useConfirm, useLock } from "./index.tsx";

function Content({ index, onContent }: { index: number; onContent: AppSpec["onContent"] }) {
  useEffect(() => {
    onContent("created", index);
    return () => onContent("destroyed", index);
  }, [index, onContent]);
  return <input data-content={index} />;
}

const mountReact =
  (strict: boolean): MountApp =>
  (container, initial) => {
    let status: LockStatus = "pending";
    let confirm: ReturnType<typeof useConfirm> = async () => false;

    function Probe() {
      status = useLock().status;
      confirm = useConfirm();
      return null;
    }

    function App({ config, locks, onContent }: AppSpec) {
      const content = (
        <>
          <Probe />
          {locks.map(({ customScreen, ...lock }, index) => (
            <Lock
              key={index}
              {...lock}
              {...(customScreen && {
                screen: ({ status, setup, unlock }) => (
                  <button
                    type="button"
                    data-custom={index}
                    onClick={status === "setup" ? setup : unlock}
                  >
                    {status}
                  </button>
                ),
              })}
            >
              <Content index={index} onContent={onContent} />
            </Lock>
          ))}
        </>
      );
      if (!config) return content;
      const { customScreen, customConfirm, ...options } = config;
      return (
        <LockConfig
          {...options}
          {...(customScreen && {
            screen: ({ status }) => (
              <button type="button" data-default-screen="">
                {status}
              </button>
            ),
          })}
          {...(customConfirm && {
            confirmScreen: ({ message, approve }) => (
              <button type="button" data-approve="" onClick={approve}>
                {message}
              </button>
            ),
          })}
        >
          {content}
        </LockConfig>
      );
    }

    const root = createRoot(container);
    const render = (spec: AppSpec) =>
      flushSync(() =>
        root.render(
          strict ? (
            <StrictMode>
              <App {...spec} />
            </StrictMode>
          ) : (
            <App {...spec} />
          ),
        ),
      );
    render(initial);
    return {
      update: render,
      unmount: () => root.unmount(),
      confirm: (message) => confirm(message),
      status: () => status,
    };
  };

describeAdapter("React", mountReact(false));
describeAdapter("React in StrictMode", mountReact(true));
