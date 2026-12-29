import { AREA_META } from "./areas";
import type { BriefItem, DecisionArea, ItemLabel, SampleRequest } from "./types";

interface QuoteSpec {
  id: string;
  area: DecisionArea;
  detail: string;
  label: Exclude<ItemLabel, "Missing">;
  quote: string;
  question: string;
  options: string[];
}

function fromQuote(text: string, spec: QuoteSpec): BriefItem {
  const start = text.indexOf(spec.quote);
  if (start === -1) {
    throw new Error(`Sample quote not found for "${spec.id}": ${spec.quote}`);
  }
  return {
    id: spec.id,
    area: spec.area,
    detail: spec.detail,
    label: spec.label,
    quote: spec.quote,
    start,
    end: start + spec.quote.length,
    source: "request",
    question: spec.question,
    options: spec.options,
  };
}

function missingItem(id: string, area: DecisionArea): BriefItem {
  const meta = AREA_META[area];
  return {
    id,
    area,
    detail: "To be confirmed",
    label: "Missing",
    quote: "",
    start: -1,
    end: -1,
    source: "request",
    question: meta.missingQuestion,
    options: meta.missingOptions,
  };
}

const BAKERY_TEXT =
  "Hi! We run a neighborhood bakery called Hearth & Crumb and need a new website to help local customers find our opening hours and place catering enquiries. We want a Home page, Menu page, Catering page, and a Contact form. Please give us a modern, clean design so it feels warm and welcoming. Maybe we can also add an online gift card section if possible. We are hoping to launch soon because our autumn menu drops next month. I will send over photos from our last shoot, and you can build the site on Squarespace.";

const SAAS_TEXT =
  "Looking for a freelancer to design and build a launch landing page for our expense-tracking app Ledgerly. The goal is to collect waitlist signups before our beta release on June 15. Deliverables are a Figma mockup and a responsive Next.js page deployed to Vercel. Please keep it simple and professional, similar to our existing blue logo. We need a hero section, pricing table, FAQ, and waitlist form. If possible, maybe add a dark mode toggle too. We have a strict budget of $2,500 and cannot use WordPress.";

const PHOTO_TEXT =
  "Hello, I am a wedding photographer needing a portfolio site to book 2027 couples. Must include a Home page, Gallery filtered by season, About page, and an Inquiry form with wedding date. I need the finished live site connected to my existing domain northlightphoto.com by September 30. All copy and high-resolution photographs will be delivered by me in a shared Drive folder before kickoff. I am done when all four pages pass mobile review and test inquiry emails arrive in my inbox. Please keep styling minimal with charcoal text on warm off-white backgrounds.";

export const SAMPLE_REQUESTS: SampleRequest[] = [
  {
    id: "bakery-site",
    title: "Neighborhood Bakery Website",
    clientType: "Local food business",
    summary: "Clear purpose and pages, vague timeline and style wording, missing roles and sign-off criteria.",
    text: BAKERY_TEXT,
    items: [
      fromQuote(BAKERY_TEXT, {
        id: "bakery-purpose",
        area: "purpose",
        detail: "Help local customers find opening hours and submit catering enquiries.",
        label: "Confirmed",
        quote: "help local customers find our opening hours and place catering enquiries",
        question: "",
        options: [],
      }),
      fromQuote(BAKERY_TEXT, {
        id: "bakery-pages-core",
        area: "pages_and_features",
        detail: "Home page, Menu page, Catering page, and a Contact form.",
        label: "Confirmed",
        quote: "Home page, Menu page, Catering page, and a Contact form",
        question: "",
        options: [],
      }),
      fromQuote(BAKERY_TEXT, {
        id: "bakery-pages-gifts",
        area: "pages_and_features",
        detail: "Online gift card section mentioned with hedges.",
        label: "Unclear",
        quote: "Maybe we can also add an online gift card section if possible",
        question: "Should the online gift card section be in phase 1 or left for later?",
        options: ["Include in phase 1", "Defer to phase 2", "Leave out"],
      }),
      missingItem("bakery-deliverables", "deliverables"),
      fromQuote(BAKERY_TEXT, {
        id: "bakery-constraints",
        area: "constraints",
        detail: "Site must be built on Squarespace.",
        label: "Confirmed",
        quote: "build the site on Squarespace",
        question: "",
        options: [],
      }),
      fromQuote(BAKERY_TEXT, {
        id: "bakery-deadline",
        area: "deadline",
        detail: "Target launch timing is vague ('soon').",
        label: "Unclear",
        quote: "hoping to launch soon because our autumn menu drops next month",
        question: "What exact calendar date do you need the site live?",
        options: ["First week of next month", "Specific date to share", "Flexible launch date"],
      }),
      fromQuote(BAKERY_TEXT, {
        id: "bakery-content",
        area: "content_provider",
        detail: "Client mentions sending photos, but copy provider is not stated.",
        label: "Unclear",
        quote: "I will send over photos from our last shoot",
        question: "Will you also provide all page copy and menu prices, or do you need copywriting?",
        options: ["Client provides photos and copy", "Client provides photos; freelancer writes copy", "Copy already drafted"],
      }),
      missingItem("bakery-responsibilities", "responsibilities"),
      missingItem("bakery-done", "done_criteria"),
      fromQuote(BAKERY_TEXT, {
        id: "bakery-style",
        area: "style",
        detail: "Uses subjective terms ('modern', 'clean').",
        label: "Unclear",
        quote: "modern, clean design so it feels warm and welcoming",
        question: "Which 2–3 reference websites capture the warm, welcoming look you want?",
        options: ["Share reference links", "Follow existing bakery signage", "Send color palette & fonts"],
      }),
    ],
  },
  {
    id: "saas-launch",
    title: "SaaS Waitlist Landing Page",
    clientType: "Early-stage software team",
    summary: "Concrete deliverables, deadline, and budget; hedged dark mode request and missing content owner.",
    text: SAAS_TEXT,
    items: [
      fromQuote(SAAS_TEXT, {
        id: "saas-purpose",
        area: "purpose",
        detail: "Collect waitlist signups before beta release.",
        label: "Confirmed",
        quote: "collect waitlist signups before our beta release on June 15",
        question: "",
        options: [],
      }),
      fromQuote(SAAS_TEXT, {
        id: "saas-pages-core",
        area: "pages_and_features",
        detail: "Hero section, pricing table, FAQ, and waitlist form.",
        label: "Confirmed",
        quote: "hero section, pricing table, FAQ, and waitlist form",
        question: "",
        options: [],
      }),
      fromQuote(SAAS_TEXT, {
        id: "saas-pages-dark",
        area: "pages_and_features",
        detail: "Dark mode toggle requested conditionally.",
        label: "Unclear",
        quote: "If possible, maybe add a dark mode toggle too",
        question: "Is the dark mode toggle required for launch or optional if budget allows?",
        options: ["Required for launch", "Optional extra", "Skip for launch"],
      }),
      fromQuote(SAAS_TEXT, {
        id: "saas-deliverables",
        area: "deliverables",
        detail: "Figma mockup and responsive Next.js page deployed to Vercel.",
        label: "Confirmed",
        quote: "a Figma mockup and a responsive Next.js page deployed to Vercel",
        question: "",
        options: [],
      }),
      fromQuote(SAAS_TEXT, {
        id: "saas-constraints",
        area: "constraints",
        detail: "Budget cap of $2,500; cannot use WordPress.",
        label: "Confirmed",
        quote: "strict budget of $2,500 and cannot use WordPress",
        question: "",
        options: [],
      }),
      fromQuote(SAAS_TEXT, {
        id: "saas-deadline",
        area: "deadline",
        detail: "Beta release deadline is June 15.",
        label: "Confirmed",
        quote: "beta release on June 15",
        question: "",
        options: [],
      }),
      missingItem("saas-content", "content_provider"),
      missingItem("saas-responsibilities", "responsibilities"),
      missingItem("saas-done", "done_criteria"),
      fromQuote(SAAS_TEXT, {
        id: "saas-style",
        area: "style",
        detail: "Uses vague terms ('simple', 'professional').",
        label: "Unclear",
        quote: "keep it simple and professional, similar to our existing blue logo",
        question: "Can you share the logo SVG, brand colors, and 1–2 landing page examples you like?",
        options: ["Will send brand kit", "Share reference URLs", "Keep minimal around logo blue"],
      }),
    ],
  },
  {
    id: "photo-portfolio",
    title: "Wedding Photographer Portfolio",
    clientType: "Independent creative",
    summary: "Strongly defined scope, content owner, deadline, and done criteria — only constraints and style links open.",
    text: PHOTO_TEXT,
    items: [
      fromQuote(PHOTO_TEXT, {
        id: "photo-purpose",
        area: "purpose",
        detail: "Book 2027 wedding couples through a portfolio website.",
        label: "Confirmed",
        quote: "book 2027 couples",
        question: "",
        options: [],
      }),
      fromQuote(PHOTO_TEXT, {
        id: "photo-pages",
        area: "pages_and_features",
        detail: "Home page, Gallery filtered by season, About page, and Inquiry form with wedding date.",
        label: "Confirmed",
        quote: "Home page, Gallery filtered by season, About page, and an Inquiry form with wedding date",
        question: "",
        options: [],
      }),
      fromQuote(PHOTO_TEXT, {
        id: "photo-deliverables",
        area: "deliverables",
        detail: "Finished live site connected to existing domain northlightphoto.com.",
        label: "Confirmed",
        quote: "finished live site connected to my existing domain northlightphoto.com",
        question: "",
        options: [],
      }),
      missingItem("photo-constraints", "constraints"),
      fromQuote(PHOTO_TEXT, {
        id: "photo-deadline",
        area: "deadline",
        detail: "Launch deadline is September 30.",
        label: "Confirmed",
        quote: "by September 30",
        question: "",
        options: [],
      }),
      fromQuote(PHOTO_TEXT, {
        id: "photo-content",
        area: "content_provider",
        detail: "Client supplies all copy and high-resolution photographs in a shared Drive folder.",
        label: "Confirmed",
        quote: "All copy and high-resolution photographs will be delivered by me in a shared Drive folder before kickoff",
        question: "",
        options: [],
      }),
      missingItem("photo-responsibilities", "responsibilities"),
      fromQuote(PHOTO_TEXT, {
        id: "photo-done",
        area: "done_criteria",
        detail: "All four pages pass mobile review and test inquiry emails arrive in client inbox.",
        label: "Confirmed",
        quote: "all four pages pass mobile review and test inquiry emails arrive in my inbox",
        question: "",
        options: [],
      }),
      fromQuote(PHOTO_TEXT, {
        id: "photo-style",
        area: "style",
        detail: "Minimal styling with charcoal text on warm off-white backgrounds.",
        label: "Confirmed",
        quote: "minimal with charcoal text on warm off-white backgrounds",
        question: "",
        options: [],
      }),
    ],
  },
];

export function getSampleById(id: string | null | undefined): SampleRequest | null {
  if (!id) return null;
  return SAMPLE_REQUESTS.find((sample) => sample.id === id) ?? null;
}

export function findMatchingSampleByText(text: string): SampleRequest | null {
  const normalized = text.replace(/\s+/g, " ").trim().toLowerCase();
  if (!normalized) return null;
  return (
    SAMPLE_REQUESTS.find(
      (sample) => sample.text.replace(/\s+/g, " ").trim().toLowerCase() === normalized,
    ) ?? null
  );
}
