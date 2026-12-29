import { z } from "zod";
import { MAX_REQUEST_CHARS, MIN_REQUEST_CHARS } from "./constants";
import { DECISION_AREAS } from "./types";

export const DecisionAreaSchema = z.enum(DECISION_AREAS);

export const ItemLabelSchema = z.enum(["Confirmed", "Unclear", "Missing"]);

export const ItemSourceSchema = z.enum(["request", "reply", "user"]);

export const AnalyzeRequestSchema = z.object({
  text: z
    .string()
    .transform((value) => value.trim())
    .refine((value) => value.length >= MIN_REQUEST_CHARS, {
      message: `Please enter at least ${MIN_REQUEST_CHARS} characters describing the request.`,
    })
    .refine((value) => value.length <= MAX_REQUEST_CHARS, {
      message: `Please keep the request within ${MAX_REQUEST_CHARS.toLocaleString()} characters.`,
    }),
});

export const RawClaimSchema = z.object({
  area: DecisionAreaSchema,
  detail: z.string().min(1).max(300),
  quote: z.string().min(1).max(600),
  ambiguous: z.boolean(),
  question: z.string().max(300).default(""),
  options: z.array(z.string().min(1).max(120)).max(5).default([]),
});

export type RawClaim = z.infer<typeof RawClaimSchema>;

export const RawAnalysisResponseSchema = z.object({
  isProjectRequest: z.boolean(),
  nonProjectReason: z.string().max(300).default(""),
  claims: z.array(RawClaimSchema).max(40).default([]),
});

export type RawAnalysisResponse = z.infer<typeof RawAnalysisResponseSchema>;

export const BriefItemSchema = z.object({
  id: z.string().min(1),
  area: DecisionAreaSchema,
  detail: z.string(),
  label: ItemLabelSchema,
  quote: z.string(),
  start: z.number().int(),
  end: z.number().int(),
  source: ItemSourceSchema,
  question: z.string(),
  options: z.array(z.string()),
});

export const AnalysisErrorCodeSchema = z.enum([
  "EMPTY_OR_SHORT",
  "TOO_LONG",
  "NO_API_KEY",
  "RATE_LIMIT",
  "AI_FAILURE",
]);

export const AnalyzeApiResponseSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ok"),
    isProjectRequest: z.literal(true),
    items: z.array(BriefItemSchema),
    discardedCount: z.number().int().min(0),
    discardedQuotes: z.array(z.string()),
  }),
  z.object({
    status: z.literal("not_project_request"),
    isProjectRequest: z.literal(false),
    nonProjectReason: z.string(),
    items: z.array(BriefItemSchema).max(0),
    discardedCount: z.literal(0),
  }),
  z.object({
    status: z.literal("error"),
    code: AnalysisErrorCodeSchema,
    message: z.string(),
  }),
]);

export type AnalyzeApiResponse = z.infer<typeof AnalyzeApiResponseSchema>;

/* Stage 4: Reply Loop Schemas */

export const ReplyRequestSchema = z.object({
  replyText: z.string().min(1).max(MAX_REQUEST_CHARS),
  remainingText: z.string().min(1).max(MAX_REQUEST_CHARS),
  currentItems: z.array(BriefItemSchema).max(60),
});

export const ReplyClaimKindSchema = z.enum([
  "answers_open",
  "changes_confirmed",
  "new_addition",
]);

export const RawReplyClaimSchema = z.object({
  kind: ReplyClaimKindSchema,
  area: DecisionAreaSchema,
  targetItemId: z.string().default(""),
  detail: z.string().min(1).max(300),
  quote: z.string().min(1).max(600),
  ambiguous: z.boolean(),
  question: z.string().max(300).default(""),
  options: z.array(z.string().min(1).max(120)).max(5).default([]),
});

export type RawReplyClaim = z.infer<typeof RawReplyClaimSchema>;

export const RawReplyResponseSchema = z.object({
  claims: z.array(RawReplyClaimSchema).max(30).default([]),
});

export type RawReplyResponse = z.infer<typeof RawReplyResponseSchema>;

export const ConflictChangeSchema = z.object({
  id: z.string(),
  area: DecisionAreaSchema,
  targetItemId: z.string(),
  oldItem: BriefItemSchema,
  newDetail: z.string(),
  newLabel: z.enum(["Confirmed", "Unclear"]),
  newQuote: z.string(),
  newStart: z.number().int(),
  newEnd: z.number().int(),
  newQuestion: z.string(),
  newOptions: z.array(z.string()),
});

export const NewAdditionSchema = z.object({
  id: z.string(),
  area: DecisionAreaSchema,
  detail: z.string(),
  label: z.enum(["Confirmed", "Unclear"]),
  quote: z.string(),
  start: z.number().int(),
  end: z.number().int(),
  question: z.string(),
  options: z.array(z.string()),
});

export const ReplyApiResponseSchema = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("ok"),
    updatedItems: z.array(BriefItemSchema),
    conflicts: z.array(ConflictChangeSchema),
    additions: z.array(NewAdditionSchema),
    appliedSummaries: z.array(z.string()),
    discardedCount: z.number().int().min(0),
    discardedQuotes: z.array(z.string()),
  }),
  z.object({
    status: z.literal("error"),
    code: AnalysisErrorCodeSchema,
    message: z.string(),
  }),
]);

export type ReplyApiResponse = z.infer<typeof ReplyApiResponseSchema>;
