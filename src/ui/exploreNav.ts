/** 「辿る」画面の履歴。タブを切り替えても残るよう App が持つ */
export interface ExploreNav {
  stack: string[];
  pos: number;
}

export const initialExploreNav: ExploreNav = { stack: ['R0'], pos: 0 };

export const currentOf = (n: ExploreNav) => n.stack[n.pos];

/** 新しい要素へ移る（進む履歴は捨てる） */
export const pushNav = (n: ExploreNav, id: string): ExploreNav =>
  currentOf(n) === id ? n : { stack: [...n.stack.slice(0, n.pos + 1), id], pos: n.pos + 1 };

export const backNav = (n: ExploreNav): ExploreNav => ({ ...n, pos: Math.max(0, n.pos - 1) });
export const forwardNav = (n: ExploreNav): ExploreNav => ({ ...n, pos: Math.min(n.stack.length - 1, n.pos + 1) });
