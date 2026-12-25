import { feedbackSender } from "@/lib/feedback";

export { FeedbackDialog } from "./FeedbackDialog";
export const feedbackAvailable = feedbackSender !== undefined;
