import { UnlockError } from "unlockkit";

document.querySelector("#code").textContent = new UnlockError("unsupported", "No support").code;
