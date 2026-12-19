// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { POST } from "@/app/api/contact/route";

const delivery = vi.fn();
const inquiry = { name: "Test User", email: "test@example.org", category: "Other", message: "A synthetic test of the contact form." };
const send = (body: string) => POST(new Request("http://localhost/api/contact", { method: "POST", body }));

beforeEach(() => {
  vi.stubGlobal("fetch", delivery.mockReset());
  vi.stubEnv("RESEND_API_KEY", "test-only");
  vi.stubEnv("CONTACT_FROM_EMAIL", "from@example.org");
  vi.stubEnv("CONTACT_TO_EMAIL", "to@example.org");
});
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it("does not forward malformed, invalid, trapped or unconfigured submissions", async () => {
  expect((await send("{")).status).toBe(400);
  expect((await send("{}")).status).toBe(400);
  expect((await send(JSON.stringify({ ...inquiry, website: "spam" }))).status).toBe(200);
  vi.stubEnv("RESEND_API_KEY", "");
  expect((await send(JSON.stringify(inquiry))).status).toBe(503);
  expect(delivery).not.toHaveBeenCalled();
});

it("distinguishes provider rejection, interrupted delivery and acceptance", async () => {
  delivery.mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockRejectedValueOnce(new Error("private test error"))
    .mockResolvedValueOnce(new Response(null, { status: 200 }));
  const body = JSON.stringify(inquiry);
  expect((await send(body)).status).toBe(502);
  const interrupted = await send(body);
  expect(interrupted.status).toBe(502);
  expect(await interrupted.text()).not.toContain("private test error");
  expect((await send(body)).status).toBe(200);
  expect(JSON.parse(delivery.mock.calls[2][1].body)).toMatchObject({ reply_to: inquiry.email, to: ["to@example.org"] });
});
