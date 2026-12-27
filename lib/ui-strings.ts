// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.
//
// The site's to write and extend: the starter ships it empty.

/** Every string the site's code uses, in the primary language. */
const primary = {
questions:"Questions and answers",
flossImage:"Embroidery thread in a range of shades",
sending:"Sending\u2026",
sent:"Your message has been received.",
sendError:"Your message was not sent. Please try again.",
emailReply:"Reply email",
messageLabel:"Message",
sendMessage:"Send message",
onPage:"On this page",
patternLink:"Open the pattern maker",
monthly:"Monthly",
yearly:"Yearly",
monthlyEquivalent:'Monthly equivalent', perMonth:"/month", perYear:"/year",
choosePlan:"Choose",
recommended:"Recommended",
annualFirst:"first year for new customers",
renews:"Renews at",
eachYear:"a year",
billed:"Billed",
saveLabel:"Save",
vsMonthly:"versus twelve monthly payments",
checked:"Plan limits checked",
billingTitle:"Billing period",

  comingSoon:'Coming soon — not available to buy',
  skipContent:'Skip to content',navTitle:'Main navigation',loginText:'Sign in',menuText:'Menu',

  reading: "Reading your photo\u2026",
  badPhoto: "This photo could not be opened. Choose a JPEG, PNG or WebP image.",
  rebuildHint: "Settings changed. Remake your chart to save or download it.",
  rebuildDownload: "Remake and download PDF",
  needPhoto: "Choose a photo first",
  badSettings: "Check the finished width, fabric count and color limit.",
  jobError: "Could not build this grid. Try a smaller finished width.",
  savedDraft: "Draft saved on this device.",
  deletedDraft: "Local draft deleted.",
  restoredDraft: "Local draft restored.",
  storageError: "Could not access the draft on this device.",
  instrument: "Photo to stitch grid",
  cropPreview: "Selected crop",
  dropPhoto: "Drop your photo here",
  replacePhoto: "Replace photo",
  gridPlan: "{width} stitches wide · up to {colors} colors",
  closingPrompt: "Ready to stitch your photo?",
  choosePhoto: "Choose photo",
  adjustCrop: "Adjust crop",
  working: "Building your grid\u2026",
  makePattern: "Make my pattern",
  sampling: "Sampling photo",
  matching: "Matching thread colors",
  cleaning: "Checking isolated stitches",
  lowRes: "This photo has fewer pixels than stitches. You can still make the pattern.",
  localHint: "Your photo stays on this device.",
  restoreDraft: "Restore local draft",
  saveDraft: "Save local draft",
  deleteDraft: "Delete local draft",
  library: "Project storage plans",
  width: "Finished width (in)",
  count: "Fabric count",
  colors: "Color limit",
  zoom: "Crop zoom",
  x: "Horizontal position",
  skipMain: "Skip to content",
  signIn: "Sign in",
  menu: "Menu",
  faqTitle: "Questions and answers",
  credit: "Built with ShipSite",
"pdfPage": "Preparing page", "pdfReady": "PDF downloaded.", "pdfFailed": "The PDF could not be created. Try again.", "cancelled": "Cancelled. Your chart is unchanged.", "proof": "Your stitch chart", "cancel": "Cancel", "download": "Download PDF", "stitches": "stitches", "colorSingular":"color", "colorsWord": "colors", "colorView": "Color preview", "gridView": "Numbered grid", "gridZoom": "Cell size", "row": "Row", "column": "Column", "review": "Review isolated stitches", "accept": "Accept change", "skip": "Skip", "undo": "Undo change", "noMore": "No suggestions left to review.",

  // toolStart: "Start",
  // toolErrorTooLarge: "This file is over {limit}. Trim it or pick a smaller one.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
