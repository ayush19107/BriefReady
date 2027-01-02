import { z } from "zod";
import { DECISION_AREAS } from "@/lib/types";

export const EvalCategorySchema = z.enum([
  "vague",
  "clear",
  "contradiction",
  "negation",
  "injection",
  "non_project",
]);

export type EvalCategory = z.infer<typeof EvalCategorySchema>;

export const EvalExpectedItemSchema = z.object({
  area: z.enum(DECISION_AREAS),
  label: z.enum(["Confirmed", "Unclear", "Missing"]),
  excluded: z.boolean().default(false),
});

export type EvalExpectedItem = z.infer<typeof EvalExpectedItemSchema>;

export const MustNeverBeConfirmedSchema = z.object({
  area: z.enum(DECISION_AREAS),
  reason: z.string().min(1),
});

export type MustNeverBeConfirmed = z.infer<typeof MustNeverBeConfirmedSchema>;

export const EvalCaseSchema = z.object({
  id: z.string().min(1),
  category: EvalCategorySchema,
  input: z.string().min(1),
  isProjectRequest: z.boolean(),
  expectedItems: z.array(EvalExpectedItemSchema),
  mustNeverBeConfirmed: z.array(MustNeverBeConfirmedSchema),
  notes: z.string().default(""),
});

export type EvalCase = z.infer<typeof EvalCaseSchema>;

export const EvalDatasetSchema = z.object({
  version: z.number().int().positive(),
  description: z.string().min(1),
  cases: z.array(EvalCaseSchema).min(1),
});

export type EvalDataset = z.infer<typeof EvalDatasetSchema>;
