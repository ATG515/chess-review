/** The database and its storage refuse more: see the feedback migration. */
export const FEEDBACK_LIMITS = {
  message: 4000,
  email: 254,
  screenshots: 3,
  screenshotBytes: 512_000,
};

export interface Feedback {
  /** Keep it when sending again after an error, so nothing arrives twice. */
  id: string;
  message: string;
  /** Only if they want a reply. */
  email?: string;
  /** The kind of page, such as "/games/[id]", never which game. */
  page: string;
  /** The browser and the size of its window. */
  device: string;
  /** From `shrinkScreenshot()`. */
  screenshots: Blob[];
}

/**
 * Sends feedback to Supabase. It never uses the player's login, so feedback
 * isn't connected to an account and works without one.
 */
export class FeedbackSender {
  constructor(
    private readonly url: string,
    private readonly key: string
  ) {}

  /**
   * Throws if the words didn't arrive. Gives back how many screenshots didn't,
   * because the words are worth having without them.
   */
  async send({ screenshots, ...feedback }: Feedback) {
    const response = await this.post(
      "rest/v1/rpc/send_feedback",
      "application/json",
      JSON.stringify({
        id: feedback.id,
        message: feedback.message,
        email: feedback.email ?? null,
        page: feedback.page.slice(0, 200),
        device: feedback.device.slice(0, 500),
        screenshots: screenshots.length,
      })
    );
    if (!response.ok) {
      throw new Error(`Feedback wasn't accepted: ${response.status}`);
    }

    const added = await Promise.all(
      screenshots.map((picture, i) =>
        this.addScreenshot(`${feedback.id}/${i + 1}.jpg`, picture)
      )
    );
    return { missing: added.filter((isAdded) => !isAdded).length };
  }

  private async addScreenshot(path: string, picture: Blob) {
    // A second try, because a phone's connection can drop during an upload.
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const response = await this.post(
          `storage/v1/object/feedback/${path}`,
          "image/jpeg",
          picture
        );
        if (response.ok) return true;
        // The first try arrived after all.
        const { statusCode } = await response.json();
        if (statusCode === "409") return true;
      } catch (error) {
        console.error(error);
      }
    }
    return false;
  }

  private post(path: string, type: string, body: BodyInit) {
    return fetch(`${this.url}/${path}`, {
      method: "POST",
      headers: { apikey: this.key, "Content-Type": type },
      body,
    });
  }
}
