import { useEffect, useRef, useState } from "react";
import { findPlayer, type FindPlayerResult } from "@/lib/games";
import { Button, Headline, TextField } from "@/ui";
import { useRetryWait } from "../retryWait";
import { type Site, SITES } from "../sites";

export type PlayerFound = Extract<
  FindPlayerResult,
  { status: "found" | "no-games" }
>;

export function UsernameStep({
  site,
  initialUsername,
  onFound,
}: {
  site: Site;
  initialUsername: string;
  onFound: (result: PlayerFound) => void;
}) {
  const { name, example } = SITES[site];
  const [username, setUsername] = useState(initialUsername);
  const [problem, setProblem] = useState<string>();
  const [retryAt, setRetryAt] = useState<number>();
  const wait = useRetryWait(retryAt);
  const [isLooking, setIsLooking] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const request = useRef<AbortController>(null);

  useEffect(() => {
    // Without scrolling, which would jump while the step is still moving in.
    input.current?.focus({ preventScroll: true });
    return () => request.current?.abort();
  }, []);

  const look = async () => {
    if (isLooking || wait) return;
    const fail = (message: string) => {
      setProblem(message);
      input.current?.focus();
    };
    if (!username.trim()) return fail("Type your username first.");

    const controller = new AbortController();
    request.current = controller;
    setIsLooking(true);
    setProblem(undefined);
    try {
      const result = await findPlayer(site, username, controller.signal);
      if (controller.signal.aborted) return;
      if (result.status === "not-answering") setRetryAt(result.retryAt);
      else if (result.status === "not-found") {
        fail("No player with this name. Check for a missing _ or number.");
      } else onFound(result);
    } catch (error) {
      if (controller.signal.aborted) return;
      console.error(error);
      fail("Something went wrong. Try again.");
    } finally {
      if (!controller.signal.aborted) setIsLooking(false);
    }
  };

  return (
    <>
      <Headline first="What’s your" second="username?" />
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void look();
        }}
        className="flex flex-col gap-24"
      >
        <TextField
          ref={input}
          label={`${name} username`}
          name="username"
          leadingIcon="user"
          placeholder={`e.g. ${example}`}
          value={username}
          onChange={(value) => {
            setUsername(value);
            setProblem(undefined);
          }}
          error={wait ? `${name} isn’t answering. Try again ${wait}.` : problem}
        />
        <Button
          type="submit"
          variant="primary"
          size="large"
          label="Find my games"
          trailingIcon="arrow-right"
          fullWidth
          loading={isLooking}
          disabled={wait !== undefined}
        />
      </form>
    </>
  );
}
