// Chaos mode (an unlock at 10 finds): gravity wanders and props bounce.
// A tiny shared flag so the props stage can read it without importing the
// unlocks (and the UI) itself. Gold is the same idea for the rook (25 finds).

export const modes = {
  chaos: false,
  gold: false,
};
