# Device matrix

Automated tests use a virtual authenticator. They do not show that a real Face ID, Touch ID or Windows Hello prompt works. This page records tests by a person on real devices. Version 1.0 is not published before every row has a result.

## Results

| Device                         | Browser           | Versions | Date | Result     |
| ------------------------------ | ----------------- | -------- | ---- | ---------- |
| Windows 11 with Windows Hello  | Chrome            |          |      | Not tested |
| Windows 11 with Windows Hello  | Edge              |          |      | Not tested |
| Windows 11 with Windows Hello  | Firefox           |          |      | Not tested |
| Mac with Touch ID              | Safari            |          |      | Not tested |
| Mac with Touch ID              | Chrome            |          |      | Not tested |
| Mac with Touch ID              | Firefox           |          |      | Not tested |
| iPhone with Face ID            | Safari            |          |      | Not tested |
| iPhone with Face ID            | Chrome            |          |      | Not tested |
| iPhone with Face ID            | Installed web app |          |      | Not tested |
| Android with fingerprint       | Chrome            |          |      | Not tested |
| Android with fingerprint       | Installed web app |          |      | Not tested |
| Computer without device unlock | Chrome            |          |      | Not tested |

## How to test

Open the [home page](https://vishalguptax.github.io/unlockkit/). Its demo uses the device's real unlock when there is one.

1. **Set up.** Press "Lock it now", then "Set up". The device asks for a face, fingerprint or PIN, and the balance appears.
2. **Unlock.** Lock it again and unlock.
3. **Cancel.** Lock it, press "Unlock" and cancel the prompt. The balance stays hidden and you can try again.
4. **PIN.** Unlock with the device PIN instead of face or fingerprint.
5. **Idle.** Do not touch anything for 12 seconds. The balance disappears.
6. **Sleep.** Unlock, put the device to sleep for 20 seconds, wake it. The balance is hidden from the first moment.
7. **Second tab.** Open the page in two tabs. Lock one. The other locks too.
8. **Ask before an action.** Press "Send ₹500 to Meera", approve, then try again and cancel.
9. **Deleted passkey.** Delete the passkey in the device's or browser's password settings, then unlock. The page explains what to do and never shows the balance.
10. **No device unlock** (last row only). The page says so, and the balance stays hidden.

Write "Pass", or the number of the step that failed and what happened.
