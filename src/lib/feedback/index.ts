import { FeedbackSender } from "./send";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/** Without Supabase there is nowhere to send it, so screens hide the button. */
export const feedbackSender =
  url && key ? new FeedbackSender(url, key) : undefined;

export { shrinkScreenshot } from "./screenshot";
export { type Feedback, FEEDBACK_LIMITS } from "./send";
