export interface MiniGame {
  id: string;
  name: string;
  rules: string;
  /** Запускает игру в root. done(true) = победа. Возвращает функцию остановки. */
  start(root: HTMLElement, done: (win: boolean, summary?: string) => void, endless?: boolean): () => void;
  /** Правила для бесконечного режима (раздел «Мини-игры») */
  endlessRules?: string;
}
