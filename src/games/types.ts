export interface MiniGame {
  id: string;
  name: string;
  rules: string;
  /** Запускает игру в root. done(true) = победа. Возвращает функцию остановки. */
  start(root: HTMLElement, done: (win: boolean) => void): () => void;
}
