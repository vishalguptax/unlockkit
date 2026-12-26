import { bootstrapApplication } from "@angular/platform-browser";
import { config } from "./app.config.ts";
import { App } from "./app.ts";

bootstrapApplication(App, config).catch((error: unknown) => console.error(error));
