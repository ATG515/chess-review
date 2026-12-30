/** A test that isn't over. It stays in this browser. */
export interface HalfwayTest {
  id: string;
  /** Both sides' moves so far, in engine notation. */
  moves: string[];
  at: number;
}

export interface TestStorage {
  load(id: string): HalfwayTest | undefined;
  /** Without moves, there is nothing to carry on with. */
  save(id: string, moves: string[]): void;
  /** The one that was played last. */
  latest(): HalfwayTest | undefined;
}

const KEY = "endgame-tests";

export const createTestStorage = (
  getStorage: () => Storage = () => window.localStorage
): TestStorage => {
  const read = (): HalfwayTest[] => {
    try {
      const saved: unknown = JSON.parse(getStorage().getItem(KEY) ?? "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  };
  return {
    load: (id) => read().find((test) => test.id === id),
    save: (id, moves) => {
      const others = read().filter((test) => test.id !== id);
      const tests = moves.length
        ? [{ id, moves, at: Date.now() }, ...others]
        : others;
      try {
        getStorage().setItem(KEY, JSON.stringify(tests));
      } catch (error) {
        // Storage can be full or blocked. The game itself can still go on.
        console.error(error);
      }
    },
    latest: () => read()[0],
  };
};
