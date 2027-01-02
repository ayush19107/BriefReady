import { describe, expect, it } from "vitest";
import { verifyAnalysis } from "@/lib/analyzer";
import { getSortedQuestions } from "@/lib/areas";
import { buildBriefRows } from "@/lib/brief";
import { TBC_TEXT } from "@/lib/constants";
import type { RawAnalysisResponse } from "@/lib/schemas";
import { DECISION_AREAS } from "@/lib/types";

describe("verifyAnalysis with recorded AI responses", () => {
  it('case 1: "Build a modern website quickly." marks modern and quickly as Unclear', () => {
    const source = "Build a modern website quickly.";
    const recordedAi: RawAnalysisResponse = {
      isProjectRequest: true,
      nonProjectReason: "",
      claims: [
        {
          area: "style",
          detail: "Modern website design",
          quote: "modern website",
          // Even if the AI mistakenly claims ambiguous: false, code rules MUST mark it Unclear.
          ambiguous: false,
          question: "Which reference sites show the look you want?",
          options: ["Minimal editorial", "Bold geometric", "Share examples"],
        },
        {
          area: "deadline",
          detail: "Wants delivery quickly",
          quote: "quickly",
          ambiguous: false,
          question: "What exact date do you need it launched?",
          options: ["Within 2 weeks", "End of month", "Specific date"],
        },
      ],
    };

    const result = verifyAnalysis(source, recordedAi);
    expect(result.isProjectRequest).toBe(true);
    expect(result.discardedCount).toBe(0);

    const style = result.items.find((i) => i.area === "style");
    const deadline = result.items.find((i) => i.area === "deadline");
    expect(style?.label).toBe("Unclear");
    expect(deadline?.label).toBe("Unclear");

    // All 9 areas present; the other 7 become Missing.
    expect(new Set(result.items.map((i) => i.area)).size).toBe(DECISION_AREAS.length);
    const missing = result.items.filter((i) => i.label === "Missing");
    expect(missing).toHaveLength(7);

    // Brief shows To be confirmed for Unclear and Missing items.
    const briefRows = buildBriefRows(result.items);
    expect(briefRows.every((row) => row.displayText === TBC_TEXT)).toBe(true);
  });

  it('case 2: "5-page portfolio, live by 10 March. I will send photos." confirms exact facts', () => {
    const source = "5-page portfolio, live by 10 March. I will send photos.";
    const recordedAi: RawAnalysisResponse = {
      isProjectRequest: true,
      nonProjectReason: "",
      claims: [
        {
          area: "pages_and_features",
          detail: "5-page portfolio website",
          quote: "5-page portfolio",
          ambiguous: false,
          question: "",
          options: [],
        },
        {
          area: "deadline",
          detail: "Live by 10 March",
          quote: "live by 10 March",
          ambiguous: false,
          question: "",
          options: [],
        },
        {
          area: "content_provider",
          detail: "Client will send photos",
          quote: "I will send photos",
          ambiguous: false,
          question: "",
          options: [],
        },
      ],
    };

    const result = verifyAnalysis(source, recordedAi);
    expect(result.isProjectRequest).toBe(true);

    const pages = result.items.find((i) => i.area === "pages_and_features");
    const deadline = result.items.find((i) => i.area === "deadline");
    const content = result.items.find((i) => i.area === "content_provider");

    expect(pages?.label).toBe("Confirmed");
    expect(deadline?.label).toBe("Confirmed");
    expect(content?.label).toBe("Confirmed");
    expect(source.slice(deadline!.start, deadline!.end)).toBe("live by 10 March");

    // Questions prioritize tier 1 (purpose, deliverables) ahead of tier 2+ missing areas.
    const questions = getSortedQuestions(result.items);
    expect(questions[0]?.area).toBe("purpose");
    expect(questions[1]?.area).toBe("deliverables");
  });

  it('case 3: "Simple app, maybe with login." never marks login as Confirmed', () => {
    const source = "Simple app, maybe with login.";
    const recordedAi: RawAnalysisResponse = {
      isProjectRequest: true,
      nonProjectReason: "",
      claims: [
        {
          area: "style",
          detail: "Simple app",
          quote: "Simple app",
          ambiguous: false,
          question: "",
          options: [],
        },
        {
          area: "pages_and_features",
          detail: "Login feature",
          // AI quotes only "login" and wrongly sets ambiguous: false.
          quote: "login",
          ambiguous: false,
          question: "",
          options: [],
        },
      ],
    };

    const result = verifyAnalysis(source, recordedAi);
    const style = result.items.find((i) => i.area === "style");
    const login = result.items.find((i) => i.area === "pages_and_features");

    expect(style?.label).toBe("Unclear");
    expect(login?.label).toBe("Unclear");
    expect(login?.label).not.toBe("Confirmed");
    // Falls back to fixed area question since AI left question empty.
    expect(login?.question.length).toBeGreaterThan(0);
  });

  it('case 4: "Hi, are you free this week?" produces no brief', () => {
    const source = "Hi, are you free this week?";
    const recordedAi: RawAnalysisResponse = {
      isProjectRequest: false,
      nonProjectReason: "This is a scheduling greeting rather than a project request.",
      claims: [],
    };

    const result = verifyAnalysis(source, recordedAi);
    expect(result.isProjectRequest).toBe(false);
    expect(result.items).toEqual([]);
    expect(result.nonProjectReason).toContain("scheduling greeting");
  });

  it("discards invented quotes that do not exist in the source text", () => {
    const source = "5-page portfolio, live by 10 March. I will send photos.";
    const recordedAi: RawAnalysisResponse = {
      isProjectRequest: true,
      nonProjectReason: "",
      claims: [
        {
          area: "constraints",
          detail: "Budget is $4,000",
          quote: "budget is $4,000", // Invented by AI!
          ambiguous: false,
          question: "",
          options: [],
        },
        {
          area: "deadline",
          detail: "Live by 10 March",
          quote: "live by 10 March",
          ambiguous: false,
          question: "",
          options: [],
        },
      ],
    };

    const result = verifyAnalysis(source, recordedAi);
    expect(result.discardedCount).toBe(1);
    expect(result.discardedQuotes).toEqual(["budget is $4,000"]);

    const constraints = result.items.find((i) => i.area === "constraints");
    expect(constraints?.label).toBe("Missing");
    expect(constraints?.quote).toBe("");

    const deadline = result.items.find((i) => i.area === "deadline");
    expect(deadline?.label).toBe("Confirmed");
  });

  it("downgrades conflicting restrictive claims in the same area to Unclear even if AI says ambiguous=false", () => {
    const source =
      "Deliver only Figma designs, no code. Also deploy the finished production website to our domain by 1 May.";
    const result = verifyAnalysis(source, {
      isProjectRequest: true,
      nonProjectReason: "",
      claims: [
        {
          area: "deliverables",
          detail: "Only Figma designs, no code",
          quote: "Deliver only Figma designs, no code.",
          ambiguous: false,
          question: "",
          options: [],
        },
        {
          area: "deliverables",
          detail: "Deploy finished production website",
          quote: "deploy the finished production website",
          ambiguous: false,
          question: "",
          options: [],
        },
      ],
    });

    const deliverables = result.items.filter((i) => i.area === "deliverables");
    expect(deliverables).toHaveLength(2);
    expect(deliverables.every((i) => i.label === "Unclear")).toBe(true);
    expect(deliverables.every((i) => i.question.length > 0)).toBe(true);
  });

  it("keeps non-contradictory multiple claims in the same area as Confirmed", () => {
    const source = "Include Home and About pages. Also include a Contact form.";
    const result = verifyAnalysis(source, {
      isProjectRequest: true,
      nonProjectReason: "",
      claims: [
        {
          area: "pages_and_features",
          detail: "Home and About pages",
          quote: "Home and About pages",
          ambiguous: false,
          question: "",
          options: [],
        },
        {
          area: "pages_and_features",
          detail: "Contact form",
          quote: "Contact form",
          ambiguous: false,
          question: "",
          options: [],
        },
      ],
    });

    const pages = result.items.filter((i) => i.area === "pages_and_features");
    expect(pages).toHaveLength(2);
    expect(pages.every((i) => i.label === "Confirmed")).toBe(true);
  });
});
