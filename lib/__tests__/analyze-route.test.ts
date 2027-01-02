import { afterEach, describe, expect, it, vi } from "vitest";
import { analyzeWithGemini } from "@/lib/gemini";
import { POST } from "@/app/api/analyze/route";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

function makeJsonRequest(body: unknown): Request {
  return new Request("http://localhost:3000/api/analyze", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("POST /api/analyze and Gemini retry logic", () => {
  it("rejects empty or short input without calling Gemini", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");

    const emptyRes = await POST(makeJsonRequest({ text: "   " }));
    expect(emptyRes.status).toBe(400);
    expect(await emptyRes.json()).toMatchObject({ status: "error", code: "EMPTY_OR_SHORT" });

    const shortRes = await POST(makeJsonRequest({ text: "hi there" }));
    expect(shortRes.status).toBe(400);
    expect(await shortRes.json()).toMatchObject({ status: "error", code: "EMPTY_OR_SHORT" });

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("returns NO_API_KEY when env vars are missing", async () => {
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GEMINI_MODEL", "");

    const res = await POST(makeJsonRequest({ text: "Build a modern website quickly." }));
    expect(res.status).toBe(503);
    expect(await res.json()).toMatchObject({ status: "error", code: "NO_API_KEY" });
  });

  it("retries once when the first Gemini response fails Zod validation", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [{ text: "{not valid json" }],
                },
              },
            ],
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        isProjectRequest: true,
                        nonProjectReason: "",
                        claims: [
                          {
                            area: "style",
                            detail: "Modern website",
                            quote: "modern website",
                            ambiguous: false,
                            question: "",
                            options: [],
                          },
                        ],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const result = await analyzeWithGemini("Build a modern website quickly.", {
      config: { apiKey: "test-key", model: "gemini-test" },
      fetchImpl: mockFetch,
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.claims).toHaveLength(1);
    }
  });

  it("returns AI_FAILURE if both attempts produce invalid output", async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [{ text: JSON.stringify({ bad: true }) }],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const result = await analyzeWithGemini("Build a modern website quickly.", {
      config: { apiKey: "test-key", model: "gemini-test" },
      fetchImpl: mockFetch,
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ ok: false, code: "AI_FAILURE" });
  });

  it("maps HTTP 429 to RATE_LIMIT without retrying blindly", async () => {
    const mockFetch = vi.fn<typeof fetch>().mockResolvedValueOnce(
      new Response("rate limited", { status: 429 }),
    );

    const result = await analyzeWithGemini("Build a modern website quickly.", {
      config: { apiKey: "test-key", model: "gemini-test" },
      fetchImpl: mockFetch,
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ ok: false, code: "RATE_LIMIT" });
  });

  it("retries once on transient HTTP 502 and succeeds on the second attempt", async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(new Response("bad gateway", { status: 502 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        isProjectRequest: true,
                        nonProjectReason: "",
                        claims: [
                          {
                            area: "deadline",
                            detail: "Live by 10 March",
                            quote: "live by 10 March",
                            ambiguous: false,
                            question: "",
                            options: [],
                          },
                        ],
                      }),
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        ),
      );

    const result = await analyzeWithGemini("5-page portfolio, live by 10 March.", {
      config: { apiKey: "test-key", model: "gemini-test" },
      fetchImpl: mockFetch,
    });

    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(result.ok).toBe(true);
  });
});
