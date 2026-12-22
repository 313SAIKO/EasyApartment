import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { test, expect } from "@playwright/test";

// React Strict Mode asks for the profile twice on load, but only in development,
// and the UI tests run a production build. This drives the API client directly.
test("requests sent together on page load share one session restore", async () => {
  let refreshes = 0;
  const server = createServer((request, response) => {
    const reply = (status: number, body: object) => {
      response.writeHead(status, { "content-type": "application/json" });
      response.end(JSON.stringify(body));
    };
    if (request.url === "/auth/refresh") {
      refreshes += 1;
      setTimeout(() => reply(201, { access_token: "restored" }), 100);
      return;
    }
    const signedIn = request.headers.authorization === "Bearer restored";
    reply(signedIn ? 200 : 401, {});
  });
  await new Promise<void>((resolve) =>
    server.listen(0, "127.0.0.1", () => resolve()),
  );
  const originals = {
    url: process.env.NEXT_PUBLIC_API_URL,
    window: Object.getOwnPropertyDescriptor(globalThis, "window"),
    localStorage: Object.getOwnPropertyDescriptor(globalThis, "localStorage"),
  };
  try {
    process.env.NEXT_PUBLIC_API_URL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    // The client only manages a session when it runs in a browser.
    Object.defineProperty(globalThis, "window", {
      configurable: true,
      value: { location: { pathname: "/admin", replace() {} } },
    });
    Object.defineProperty(globalThis, "localStorage", {
      configurable: true,
      value: { removeItem() {} },
    });
    const { fetchWithAuth } = await import("../src/lib/fetchWithAuth");
    const results = await Promise.allSettled([
      fetchWithAuth("/auth/profile"),
      fetchWithAuth("/auth/profile"),
    ]);
    expect(results.map((result) => result.status)).toEqual([
      "fulfilled",
      "fulfilled",
    ]);
    expect(refreshes).toBe(1);
  } finally {
    if (originals.url === undefined) delete process.env.NEXT_PUBLIC_API_URL;
    else process.env.NEXT_PUBLIC_API_URL = originals.url;
    for (const name of ["window", "localStorage"] as const) {
      const original = originals[name];
      if (original) Object.defineProperty(globalThis, name, original);
      else Reflect.deleteProperty(globalThis, name);
    }
    server.closeAllConnections();
    server.close();
  }
});
