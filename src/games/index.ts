// Выбор мини-игры за подсказку
import type { MiniGame } from './types';
import { match3 } from './match3';
import { memory } from './memory';
import { koi } from './koi';

const SOON = [{ name: 'Вторая игра', rules: 'Скоро' }, { name: 'Третья игра', rules: 'Скоро' }];
export const GAMES: MiniGame[] = [match3, koi, memory];

const $ = (s: string) => document.querySelector(s) as HTMLElement;
let stop: (() => void) | null = null;

export function openGames(games: MiniGame[], onResult: (win: boolean) => void) {
  const box = $('#mg'), body = $('#mgbody');
  const close = () => { stop?.(); stop = null; box.hidden = true; };
  $('#mgclose').onclick = () => { close(); onResult(false); };

  const list = () => {
    $('#mgtitle').textContent = 'Подсказка за игру';
    body.innerHTML = `<p class="mgtext">Выиграй в мини-игру, и подсказка твоя.</p><div class="mglist">${
      games.map((g, k) => `<button data-k="${k}"><b>${g.name}</b><small>${g.rules}</small></button>`).join('')}${
      SOON.slice(0, 3 - games.length).map(g => `<button disabled><b>${g.name}</b><small>${g.rules}</small></button>`).join('')}</div>`;
    body.querySelectorAll<HTMLElement>('[data-k]').forEach(b => (b.onclick = () => play(games[+b.dataset.k!])));
  };

  const play = (g: MiniGame) => {
    $('#mgtitle').textContent = g.name;
    body.innerHTML = '<div id="mgplay"></div>';
    stop = g.start($('#mgplay'), win => {
      stop = null;
      body.innerHTML = `<div class="mgres"><h4>${win ? 'Победа!' : 'Не вышло'}</h4><p>${win ? 'Подсказка уже на поле.' : 'Попробуй ещё раз или выбери другую игру.'}</p>
        <div class="row">${win ? '<button class="big" id="mgok">К судоку</button>' : '<button class="big" id="mgagain">Ещё раз</button><button class="ghost" id="mgback">Другая игра</button>'}</div></div>`;
      if (win) { onResult(true); $('#mgok').onclick = close; }
      else { $('#mgagain').onclick = () => play(g); $('#mgback').onclick = list; }
    });
  };

  box.hidden = false;
  list();
}
