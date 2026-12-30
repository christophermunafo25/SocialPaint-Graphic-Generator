// The steps a public link's page lists under How it works: CJ's three
// (D52), in the order the page runs. They read the same whatever the
// graphic is for (D50): a speaker's announcement, a product launch, a job,
// a quote. No step says who is filling it in, what it announces or which
// network it goes to.

export type HowStepId = "details" | "download" | "post";

export interface HowStep {
  id: HowStepId;
  title: string;
  detail: string;
}

const STEPS: HowStep[] = [
  { id: "details", title: "Fill in details", detail: "The preview updates as you go." },
  { id: "download", title: "Download your graphic", detail: "You get a full-size PNG." },
  // No network takes a picture from a link (lib/share/linkedin), so the
  // visitor adds the file they downloaded.
  { id: "post", title: "Post to socials", detail: "Attach the file to your post." },
];

/** The link's steps: all three, or the last two when it asks for nothing. */
export function howItWorks({ hasFields }: { hasFields: boolean }): HowStep[] {
  return hasFields ? STEPS : STEPS.slice(1);
}
