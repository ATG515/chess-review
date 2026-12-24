import { Headline } from "../headline/Headline";

export interface GameStoryProps {
  headline: { first: string; second?: string };
  /** How the game went, in two to four short sentences, 35 words at most. */
  story: string;
}

export function GameStory({ headline, story }: GameStoryProps) {
  return (
    <section className="flex flex-col gap-8">
      <Headline size="panel" {...headline} />
      {/* Another story fades in where the last one was. */}
      <p key={story} className="type-body-m text-secondary appear">
        {story}
      </p>
    </section>
  );
}
