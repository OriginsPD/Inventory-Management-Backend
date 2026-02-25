import { describe, expect, it } from "bun:test";
import { Elysia } from "elysia";

const app = new Elysia()
  .get("/health", () => ({ status: "ok" }));

describe("Elysia", () => {
    it("health check returns 200", async () => {
        const response = await app.handle(new Request("http://localhost/health"));
        expect(response.status).toBe(200);
        const json = await response.json();
        expect(json).toEqual({ status: "ok" });
    });
});
