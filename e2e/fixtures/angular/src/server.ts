import { createReadStream } from "node:fs";
import { createServer } from "node:http";
import { basename, join } from "node:path";
import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from "@angular/ssr/node";

const browserFiles = join(import.meta.dirname, "../browser");
const engine = new AngularNodeAppEngine({ allowedHosts: ["localhost"] });

export const reqHandler = createNodeRequestHandler(async (request, response) => {
  if (request.url?.endsWith(".js")) {
    response.setHeader("content-type", "text/javascript");
    createReadStream(join(browserFiles, basename(request.url)))
      .on("error", () => response.writeHead(404).end())
      .pipe(response);
    return;
  }
  const page = await engine.handle(request);
  if (page) await writeResponseToNodeResponse(page, response);
  else response.writeHead(404).end();
});

if (isMainModule(import.meta.url)) {
  createServer(reqHandler).listen(Number(process.env.PORT), "localhost");
}
