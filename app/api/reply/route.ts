import { NextResponse } from "next/server";
import { MAX_REQUEST_CHARS } from "@/lib/constants";
import { analyzeReplyWithGemini } from "@/lib/gemini";
import { apiRateLimiter, getClientIp } from "@/lib/rate-limit";
import { applyReplyProposals } from "@/lib/reply";
import { ReplyRequestSchema, type ReplyApiResponse } from "@/lib/schemas";

const MAX_REPLY_BODY_BYTES = 96 * 1024;

export async function POST(request: Request): Promise<NextResponse<ReplyApiResponse>> {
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
  if (new TextEncoder().encode(rawBody).byteLength > MAX_REPLY_BODY_BYTES) {
    return NextResponse.json(
      {
        status: "error",
        code: "TOO_LONG",
        message: `Please shorten the reply to ${MAX_REQUEST_CHARS.toLocaleString()} characters or fewer.`,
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
        message: "Please provide a valid reply payload.",
      },
      { status: 400 },
    );
  }

  const parsed = ReplyRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        status: "error",
        code: "EMPTY_OR_SHORT",
        message: parsed.error.issues[0]?.message ?? "Invalid reply payload.",
      },
      { status: 400 },
    );
  }

  const { replyText, remainingText, currentItems } = parsed.data;
  const geminiResult = await analyzeReplyWithGemini(remainingText, currentItems);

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

  // Verify every quote against the FULL original `replyText` in code.
  const applied = applyReplyProposals(currentItems, replyText, geminiResult.data.claims);

  return NextResponse.json({
    status: "ok",
    updatedItems: applied.updatedItems,
    conflicts: applied.conflicts,
    additions: applied.additions,
    appliedSummaries: applied.appliedSummaries,
    discardedCount: applied.discardedCount,
    discardedQuotes: applied.discardedQuotes,
  });
}
