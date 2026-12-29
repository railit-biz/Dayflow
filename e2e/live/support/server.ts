// playwright.config.ts 의 webServer 가 띄운다: node --import tsx e2e/live/support/server.ts
import { createServer } from "node:http";
import { FakeBackend } from "./backend";
import { BACKEND_URL } from "./env";

const backend = new FakeBackend();
const { hostname, port } = new URL(BACKEND_URL);

createServer((incoming, outgoing) => {
  const chunks: Buffer[] = [];
  incoming.on("data", (chunk: Buffer) => chunks.push(chunk));
  incoming.on("end", () => {
    const headers = Object.entries(incoming.headers).map(([name, value]): [string, string] => [name, String(value)]);
    const request = new Request(new URL(incoming.url ?? "/", BACKEND_URL), {
      method: incoming.method,
      headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    });
    void backend.handle(request).then(async (response) => {
      outgoing.writeHead(response.status, Object.fromEntries(response.headers));
      outgoing.end(Buffer.from(await response.arrayBuffer()));
    });
  });
}).listen(Number(port), hostname);
