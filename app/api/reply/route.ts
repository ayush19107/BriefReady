import { NextResponse } from "next/server";
import { analyzeReplyWithGemini } from "@/lib/gemini";
import { applyReplyProposals } from "@/lib/reply";
import { ReplyRequestSchema, type ReplyApiResponse } from "@/lib/schemas";

export async function POST(request: Request): Promise<NextResponse<ReplyApiResponse>> {
  let body: unknown;
  try {
    body = await request.json();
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
