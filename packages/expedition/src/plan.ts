/**
 * Planning the next wave of expeditions: the cards the next draws come from (a player's remaining deck) and the
 * depletion when several expeditions fly to the same system.
 */
import { DEFAULT_DECK, type DeckCard } from '@pr0hub/core/deck';
import { depletionChance } from './evaluate.js';

/**
 * Cards of the next `draws` expeditions, as one deck whose shares are the average chance of each card per draw.
 *
 * Without replacement, every single one of the next draws has the shares of the remaining cards as its chances (the
 * draws are exchangeable), as long as the deck lasts: draws after its last card come from a fresh, full deck. So the
 * first min(draws, remaining) draws count with the remaining cards, the rest with the full deck.
 */
export function nextDeck(remaining: readonly DeckCard[], draws = 1, full: readonly DeckCard[] = DEFAULT_DECK): DeckCard[] {
  const left = remaining.reduce((s, c) => s + Math.max(0, c.count), 0);
  const fullTotal = full.reduce((s, c) => s + c.count, 0);
  const n = Math.max(1, Math.floor(draws));
  if (left <= 0) return full.map((c) => ({ ...c }));
  const fromRemaining = Math.min(n, left) / n;
  const fromFull = 1 - fromRemaining;
  const key = (c: DeckCard) => `${c.type}:${c.size}`;
  const shares = new Map<string, DeckCard>();
  const add = (c: DeckCard, share: number) => {
    if (share <= 0) return;
    const k = key(c);
    const card = shares.get(k) ?? { type: c.type, size: c.size, count: 0 };
    card.count += share;
    shares.set(k, card);
  };
  for (const c of remaining) add(c, (fromRemaining * Math.max(0, c.count)) / left);
  if (fromFull > 0 && fullTotal > 0) for (const c of full) add(c, (fromFull * c.count) / fullTotal);
  // shares of 1000 cards (only the ratios count)
  return [...shares.values()].map((c) => ({ ...c, count: c.count * 1000 }));
}

/**
 * Average chance (0-1) that the system is depleted for a wave of `wave` expeditions to the same system after `known`
 * others within 24 hours: the k-th of the wave counts known + k expeditions.
 */
export function waveDepletion(known: number, wave = 1): number {
  const n = Math.max(1, Math.floor(wave));
  let sum = 0;
  for (let k = 1; k <= n; k++) sum += depletionChance(Math.max(0, known) + k);
  return sum / n;
}
