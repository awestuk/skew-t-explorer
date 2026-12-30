const stages = Array.from({ length: 72 }, (_, i) => (i < 54 ? 6 * (i + 1) : 324 + 2 * (i - 53)));
const decks = [12, 24, 36, 48, 72, 96, 132, 180, 240, 300, 360];
module.exports = { stages, decks };
