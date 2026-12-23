/** The part of the explanations that runs on the server, for `src/pages/api`. */
export { isWordingRequest, type WordingResponse } from "./ai/request";
export { WordingFailed, writeWording } from "./ai/write";
