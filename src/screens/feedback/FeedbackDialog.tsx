import Link from "next/link";
import { useRouter } from "next/router";
import { useState } from "react";
import { routes } from "@/config/routes";
import {
  FEEDBACK_LIMITS,
  feedbackSender,
  shrinkScreenshot,
} from "@/lib/feedback";
import {
  Dialog,
  type Screenshot,
  ScreenshotPicker,
  showToast,
  TextField,
} from "@/ui";

type Picture = Screenshot & { blob: Blob };

const MAX = FEEDBACK_LIMITS.screenshots;
const EMAIL = /^\S+@\S+\.\S+$/;

/** Closing it keeps what was written, until it is sent or the page reloads. */
export function FeedbackDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { pathname } = useRouter();
  // Stays the same until it is sent, so trying again never sends it twice.
  const [id, setId] = useState<string>();
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [pictures, setPictures] = useState<Picture[]>([]);
  const [pictureError, setPictureError] = useState<string>();
  const [emailError, setEmailError] = useState<string>();
  const [hasFailed, setHasFailed] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const add = async (files: File[]) => {
    const room = MAX - pictures.length;
    setPictureError(
      files.length > room ? `You can add up to ${MAX} screenshots.` : undefined
    );
    for (const file of files.slice(0, Math.max(room, 0))) {
      try {
        const blob = await shrinkScreenshot(file);
        const picture = {
          id: crypto.randomUUID(),
          src: URL.createObjectURL(blob),
          blob,
        };
        // Others may have been added while this one was made smaller.
        setPictures((now) => [...now, picture].slice(0, MAX));
      } catch (error) {
        console.error(error);
        setPictureError("We couldn’t read that picture. Try a PNG or JPG.");
      }
    }
  };

  const remove = (pictureId: string) => {
    const picture = pictures.find((item) => item.id === pictureId);
    if (picture) URL.revokeObjectURL(picture.src);
    setPictures((now) => now.filter((item) => item.id !== pictureId));
    setPictureError(undefined);
  };

  const clear = () => {
    for (const { src } of pictures) URL.revokeObjectURL(src);
    setId(undefined);
    setMessage("");
    setEmail("");
    setPictures([]);
    setPictureError(undefined);
  };

  const checkEmail = () => {
    const isFine = !email.trim() || EMAIL.test(email.trim());
    setEmailError(
      isFine ? undefined : "Check the address, or leave this empty."
    );
    return isFine;
  };

  const send = async () => {
    if (!feedbackSender || !checkEmail()) return;
    const feedbackId = id ?? crypto.randomUUID();
    setId(feedbackId);
    setHasFailed(false);
    setIsSending(true);
    try {
      const { missing } = await feedbackSender.send({
        id: feedbackId,
        message: message.trim(),
        email: email.trim() || undefined,
        page: pathname,
        device: `${navigator.userAgent}, ${window.innerWidth}×${window.innerHeight}`,
        screenshots: pictures.map(({ blob }) => blob),
      });
      clear();
      onClose();
      showToast(
        missing > 0
          ? {
              message:
                "Thanks, we got your message, but not all of the screenshots.",
            }
          : { message: "Thanks for your feedback", tone: "success" }
      );
    } catch (error) {
      console.error(error);
      setHasFailed(true);
    }
    setIsSending(false);
  };

  return (
    <Dialog
      open={open}
      onClose={() => !isSending && onClose()}
      title="Give feedback"
      body="Tell us what’s broken, confusing or missing. Screenshots help."
      confirm={{
        label: "Send feedback",
        loading: isSending,
        disabled: !message.trim(),
        onSelect: () => void send(),
      }}
    >
      <TextField
        label="Your feedback"
        value={message}
        onChange={setMessage}
        rows={5}
        prose
        maxLength={FEEDBACK_LIMITS.message}
        disabled={isSending}
      />
      <ScreenshotPicker
        label="Screenshots (optional)"
        screenshots={pictures}
        max={MAX}
        onAdd={(files) => void add(files)}
        onRemove={remove}
        error={pictureError}
        disabled={isSending}
      />
      <TextField
        label="Email, if you’d like a reply (optional)"
        value={email}
        onChange={(value) => {
          setEmail(value);
          setEmailError(undefined);
        }}
        onBlur={checkEmail}
        error={emailError}
        autoComplete="email"
        maxLength={FEEDBACK_LIMITS.email}
        disabled={isSending}
      />
      <p className="type-caption text-tertiary">
        We also get the kind of page you’re on and your browser’s type.{" "}
        <Link
          href={routes.privacy}
          // In its own tab, so that what they wrote stays here.
          target="_blank"
          className="rounded-sm underline underline-offset-2 focus-ring"
        >
          Privacy policy
        </Link>
      </p>
      {hasFailed && (
        <p role="alert" className="type-body-s text-status-danger">
          We couldn’t send that. Check your connection and try again.
        </p>
      )}
    </Dialog>
  );
}
