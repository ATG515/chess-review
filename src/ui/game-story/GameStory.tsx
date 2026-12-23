import { Headline } from "../headline/Headline";
import { Icon } from "../icon/Icon";

export interface GameStoryProps {
  headline: { first: string; second?: string };
  /** How the game went, in two to four sentences. */
  story: string;
  /** What to work on, the most useful first. Two at most. */
  lessons: {
    title: string;
    text: string;
    /** The move that shows it: "16… Bc6". */
    move: string;
    /** Goes to that move. */
    onOpen: () => void;
  }[];
}

export function GameStory({ headline, story, lessons }: GameStoryProps) {
  return (
    <section className="flex flex-col gap-16">
      <div className="flex flex-col gap-8">
        <Headline size="panel" {...headline} />
        {/* Another story fades in where the last one was. */}
        <p key={story} className="type-body-m text-secondary appear">
          {story}
        </p>
      </div>
      {lessons.length > 0 && (
        <div className="flex flex-col gap-8">
          <h3 className="type-title-m text-primary">What to work on</h3>
          <ul className="flex flex-col gap-8">
            {lessons.map(({ title, text, move, onOpen }) => (
              <li key={title}>
                <button
                  type="button"
                  onClick={onOpen}
                  className="flex w-full cursor-pointer items-center gap-12 rounded-md bg-inset px-12 py-12 text-left focus-ring wash"
                >
                  <span className="flex min-w-0 flex-1 flex-col gap-2">
                    <span className="type-label-m text-primary">{title}</span>
                    <span className="type-body-s text-secondary">{text}</span>
                  </span>
                  <span className="sr-only">Go to {move}</span>
                  <Icon name="chevron-right" size={16} />
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
