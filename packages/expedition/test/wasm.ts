import { existsSync, readFileSync } from 'node:fs';
import type { Fight } from '@pr0hub/battle';

/** The Battlerust engine of `@pr0hub/battle` when it is built (`pnpm build:battle`); battle suites skip without it. */
const file = new URL('../../battle/wasm/battlerust_bg.wasm', import.meta.url);
export const hasEngine = existsSync(file);

let fight: Fight = () => {
  throw new Error('Battlerust WASM missing: run `pnpm build:battle`');
};
if (hasEngine) {
  const wasm = await import('../../battle/wasm/battlerust.js' as string);
  wasm.initSync({ module: readFileSync(file) });
  fight = wasm.wasm_fight_battle_rounds;
}
export { fight };
