import { type ApplicationConfig, provideZonelessChangeDetection } from "@angular/core";
import { provideClientHydration } from "@angular/platform-browser";
import { provideLock } from "@unlockkit/angular";

// No `onRecover`: the development warning about it must not reach a production build.
export const config: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideClientHydration(),
    provideLock({ appName: "Fixture" }),
  ],
};
