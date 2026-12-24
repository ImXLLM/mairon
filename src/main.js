// Mairon — entry point. Block A: project skeleton.
// The game is built block by block, with every decision asked from the owner.

export const GAME = {
  name: 'Mairon',
  nameFa: 'مایرون',
  version: '0.0.1',
  block: 'A — skeleton',
};

const el = document.getElementById('status');
if (el) el.textContent = `${GAME.nameFa} — ${GAME.block} ✅`;
console.log('[mairon] boot', GAME);
