import { UnlockError } from "unlockkit";
import "unlockkit/styles.css";

document.querySelector("#code").textContent = new UnlockError("unsupported", "No support").code;
