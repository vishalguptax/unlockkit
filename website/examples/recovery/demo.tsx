import { createFakeAuthenticator } from "unlockkit/testing";

export { App } from "./react.tsx";

const device = createFakeAuthenticator();
const { get } = navigator.credentials;
// The passkey is always lost here: setup works, and unlocking never does.
navigator.credentials.get = (options) => {
  device.behavior = "cancel";
  return get(options).finally(() => {
    device.behavior = "approve";
  });
};
