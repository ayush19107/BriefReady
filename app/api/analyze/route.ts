import { NextResponse } from "next/server";
import { verifyAnalysis } from "@/lib/analyzer";
import { MAX_REQUEST_CHARS, MIN_REQUEST_CHARS } from "@/lib/constants";
import { analyzeWithGemini } from "@/lib/gemini";
import { apiRateLimiter, getClientIp } from "@/lib/rate-limit";
import { AnalyzeRequestSchema, type AnalyzeApiResponse } from "@/lib/schemas";

const MAX_BODY_BYTES = 32 * 1024;

export async function POST(request: Request): Promise<NextResponse<AnalyzeApiResponse>> {
  const limit = apiRateLimiter.check(getClientIp(request));
  if (!limit.allowed) {
    return NextResponse.json(
      {
        status: "error",
        code: "RATE_LIMIT",
        message: "Too many requests from this network. Please wait a moment and retry.",
      },
      {
        status: 429,
        headers: { "Retry-After": String(limit.retryAfterSeconds) },
      },
    );
  }

  const rawBody = await request.text();
  if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
    return NextResponse.json(
      {
        status: "error",
        code: "TOO_LONG",
        message: `Please shorten the request to ${MAX_REQUEST_CHARS.toLocaleString()} characters or fewer.`,
      },
      { status: 413 },
    );
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json(
      {
        status: "error",
        code: "EMPTY_OR_SHORT",
        message: "Please provide a valid request payload.",
      },
      { status: 400 },
    );
  }

  const rawText =
    body && typeof body === "object" && "text" in body && typeof body.text === "string"
      ? body.text.trim()
      : "";

  if (rawText.length < MIN_REQUEST_CHARS) {
    return NextResponse.json(
      {
        status: "error",
        code: "EMPTY_OR_SHORT",
        message: `Please paste at least ${MIN_REQUEST_CHARS} characters before analyzing.`,
      },
      { status: 400 },
    );
  }

  if (rawText.length > MAX_REQUEST_CHARS) {
    return NextResponse.json(
      {
        status: "error",
        code: "TOO_LONG",
        message: `Please shorten the request to ${MAX_REQUEST_CHARS.toLocaleString()} characters or fewer.`,
      },
      { status: 400 },
    );
  }

  const parsed = AnalyzeRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        status: "error",
        code: "EMPTY_OR_SHORT",
        message: parsed.error.issues[0]?.message ?? "Invalid request text.",
      },
      { status: 400 },
    );
  }

  const geminiResult = await analyzeWithGemini(parsed.data.text);
  if (!geminiResult.ok) {
    const httpStatus =
      geminiResult.code === "RATE_LIMIT"
        ? 429
        : geminiResult.code === "NO_API_KEY"
          ? 503
          : 502;
    return NextResponse.json(
      {
        status: "error",
        code: geminiResult.code,
        message: geminiResult.message,
      },
      { status: httpStatus },
    );
  }

  const verified = verifyAnalysis(parsed.data.text, geminiResult.data);

  if (!verified.isProjectRequest) {
    return NextResponse.json({
      status: "not_project_request",
      isProjectRequest: false,
      nonProjectReason: verified.nonProjectReason,
      items: [],
      discardedCount: 0,
    });
  }

  return NextResponse.json({
    status: "ok",
    isProjectRequest: true,
    items: verified.items,
    discardedCount: verified.discardedCount,
    discardedQuotes: verified.discardedQuotes,
  });
}
