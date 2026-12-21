import { readError } from './api';
import { computed, inject, nextTick, onBeforeUnmount, provide, ref, watch, type Directive, type InjectionKey, type Ref, type WatchSource } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { UniContext } from './apiTypes';
import { protectionStatus } from './format';

export type { MarketRate, UniContext } from './apiTypes';

const KEY: InjectionKey<Ref<UniContext | null>> = Symbol('uni');

export function provideUni(ctx: Ref<UniContext | null>) {
  provide(KEY, ctx);
}

/** Universe/group context loaded by UniverseLayout. */
export function useUni() {
  const ctx = inject(KEY)!;
  return { ctx, uni: computed(() => ctx.value?.universe.slug ?? '') };
}

/**
 * Status of a player with weak/strong derived from the own total points where the universe's noob protection is set
 * (`protectionStatus`); outside of a universe or without the target's points the synced status stays.
 */
export function useProtection() {
  const ctx = inject(KEY, null);
  return (status: string[], points: number | null | undefined) =>
    ctx?.value ? protectionStatus(ctx.value.universe.settings, ctx.value.player?.points, points, status) : status;
}

/** A column of a typed row by its sort key (for `useSort` getters that fall back to the key itself). */
export const fieldOf = (row: object, key: string): unknown => (row as Record<string, unknown>)[key];

/** Client-side table sorting. `get` maps a row and key to a sortable value. */
export function useSort<T>(rows: Ref<T[]>, get: (row: T, key: string) => unknown, initial: string, desc = true) {
  const key = ref(initial);
  const descending = ref(desc);
  const sorted = computed(() => {
    const k = key.value;
    const dir = descending.value ? -1 : 1;
    // each row's value once, not twice per comparison (long lists, values read through reactive proxies)
    const keyed = rows.value.map((row) => ({ row, v: get(row, k) }));
    return keyed.sort(({ v: va }, { v: vb }) => {
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === 'string' || typeof vb === 'string') return String(va).localeCompare(String(vb)) * dir;
      return ((va as number) - (vb as number)) * dir;
    }).map((x) => x.row);
  });
  const sortBy = (k: string) => {
    if (key.value === k) descending.value = !descending.value;
    else {
      key.value = k;
      descending.value = true;
    }
  };
  /** Direction of a column for its header (SortMark), null when not sorted by it. */
  const direction = (k: string) => (key.value === k ? (descending.value ? 'desc' : 'asc') : null);
  return { sorted, sortBy, direction, key, descending };
}

/**
 * Renders a long list in steps: the first `step` items, the next ones when the `sentinel` element (placed after the
 * list) comes near the visible area: the scroll box of a `.table-wrap` around it, otherwise the window. Starts over
 * when the list changes (sorting, filters), so these only cost the rendered rows. With `resetOn` only when that
 * changes: a list reloaded with live data keeps the rows shown and the scroll position.
 */
export function useProgressive<T>(list: Ref<T[]>, step = 150, resetOn?: WatchSource) {
  const count = ref(step);
  const shown = computed(() => list.value.slice(0, count.value));
  const more = computed(() => count.value < list.value.length);
  const sentinel = ref<HTMLElement | null>(null);
  let box: Element | null = null;
  watch(resetOn ?? list, () => {
    count.value = step;
    // a table scrolled down would load the next rows right away; the new order starts at the top anyway
    if (box) box.scrollTop = 0;
  });
  watch(sentinel, (el, _, onCleanup) => {
    if (!el) return;
    box = el.closest('.table-wrap');
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        count.value += step;
        // still in sight after rendering (tall screen, fast scrolling): observing again reports it once more
        nextTick(() => {
          observer.unobserve(el);
          observer.observe(el);
        });
      },
      { root: box, rootMargin: '600px' },
    );
    observer.observe(el);
    onCleanup(() => observer.disconnect());
  });
  return { shown, more, sentinel };
}

/**
 * Loads a view's data. Only the answer to the newest request is applied (with fast navigation an older answer
 * could arrive last and win), and a failure ends up in `error` instead of an unhandled rejection.
 * `load()` returns the data, or undefined if the request failed or a newer one was started.
 */
export function useLoader<T>(fetch: () => Promise<T>) {
  const data = ref<T | null>(null) as Ref<T | null>;
  const error = ref('');
  let latest = 0;
  async function load(): Promise<T | undefined> {
    const id = ++latest;
    try {
      const res = await fetch();
      if (id !== latest) return undefined;
      data.value = res;
      error.value = '';
      return res;
    } catch (e) {
      if (id === latest) error.value = readError(e);
      return undefined;
    }
  }
  return { data, error, load };
}

/** Per-viewer remembered setting (localStorage, falls back to memory). */
export function useStored<T>(name: string, initial: T): Ref<T> {
  let start = initial;
  try {
    const raw = localStorage.getItem('hub.' + name);
    if (raw != null) start = JSON.parse(raw);
  } catch {
    /* storage unavailable */
  }
  const r = ref(start) as Ref<T>;
  watch(
    r,
    (value) => {
      try {
        localStorage.setItem('hub.' + name, JSON.stringify(value));
      } catch {
        /* storage unavailable */
      }
    },
    { deep: true },
  );
  return r;
}

/**
 * Player dialog: the player id lives in the `player` query parameter, so the browser's back button
 * closes the dialog and a link to a page with the dialog open can be shared.
 */
/** Positive integer player id from a route param or query; anything else is no player. */
export function playerIdOf(v: unknown): number | null {
  const n = Number(Array.isArray(v) ? v[0] : v);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function usePlayerDialog() {
  const route = useRoute();
  const router = useRouter();
  const id = computed(() => playerIdOf(route.query.player));
  const open = (playerId: number) => router.push({ query: { ...route.query, player: String(playerId) } });
  const close = () => {
    const { player: _, ...rest } = route.query;
    router.push({ query: rest });
  };
  return { id, open, close };
}

/** Open overlays (dialog, drawer, sheet) that block page scrolling; the body scrolls again once all are closed. */
let scrollLocks = 0;

/** No page scrolling behind an overlay while `active` is true. */
export function useScrollLock(active: Ref<boolean>) {
  let held = false;
  const set = (on: boolean) => {
    if (on === held) return;
    held = on;
    scrollLocks += on ? 1 : -1;
    document.body.style.overflow = scrollLocks > 0 ? 'hidden' : '';
  };
  watch(active, set, { immediate: true });
  onBeforeUnmount(() => set(false));
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Keeps the keyboard inside a dialog while `active`: Tab and Shift+Tab cycle through its focusable elements, focus
 * moves into it when it opens (unless something inside has it already) and back to where it was when it closes.
 */
export function useFocusTrap(container: Ref<HTMLElement | null>, active: Ref<boolean>) {
  let before: HTMLElement | null = null;
  const focusables = () =>
    [...(container.value?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])].filter((el) => el.offsetParent !== null || el === document.activeElement);
  function onKey(e: KeyboardEvent) {
    if (!active.value || e.key !== 'Tab' || !container.value) return;
    const items = focusables();
    if (!items.length) {
      e.preventDefault();
      container.value.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const inside = container.value.contains(document.activeElement);
    if (e.shiftKey && (document.activeElement === first || !inside)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
      e.preventDefault();
      first.focus();
    }
  }
  watch(
    active,
    async (on) => {
      if (on) {
        before = document.activeElement as HTMLElement | null;
        document.addEventListener('keydown', onKey);
        await nextTick();
        if (container.value && !container.value.contains(document.activeElement)) (focusables()[0] ?? container.value).focus({ preventScroll: true });
      } else {
        document.removeEventListener('keydown', onKey);
        if (before?.isConnected) before.focus({ preventScroll: true });
        before = null;
      }
    },
    { immediate: true },
  );
  onBeforeUnmount(() => document.removeEventListener('keydown', onKey));
}

/** Reactive media query, e.g. the mobile layout breakpoint. */
export function useMediaQuery(query: string): Ref<boolean> {
  const mq = window.matchMedia(query);
  const matches = ref(mq.matches);
  const update = () => (matches.value = mq.matches);
  mq.addEventListener('change', update);
  onBeforeUnmount(() => mq.removeEventListener('change', update));
  return matches;
}

/** Same breakpoint as the mobile layout in style.css. */
export const useMobile = () => useMediaQuery('(max-width: 800px)');

/**
 * Whether a `<select>` has the focus. A phone's native picker stalls or opens twice when the page does heavy work
 * or renders anew right then: periodic recalculations wait while this is true.
 */
export function useSelectFocused(): Ref<boolean> {
  const focused = ref(document.activeElement instanceof HTMLSelectElement);
  const onFocusIn = (e: FocusEvent) => (focused.value = e.target instanceof HTMLSelectElement);
  const onFocusOut = (e: FocusEvent) => (focused.value = e.relatedTarget instanceof HTMLSelectElement);
  document.addEventListener('focusin', onFocusIn);
  document.addEventListener('focusout', onFocusOut);
  onBeforeUnmount(() => {
    document.removeEventListener('focusin', onFocusIn);
    document.removeEventListener('focusout', onFocusOut);
  });
  return focused;
}

/**
 * `v-stack` / `v-stack="n"` on a `table.data`: on mobile (style.css) every row becomes a card. The column
 * headers are copied into the cells as labels; the first n cells of a row (default 1) form its title line.
 * Cells with the class `m-hide` are left out on mobile, `m-wide` cells take a whole line (long values).
 * A tooltip (`Hint`) in a header is not part of the label; on mobile it belongs next to the table's heading.
 */
function stackLabels(table: HTMLTableElement, heads = 1) {
  table.classList.add('stack');
  const rows = [...table.rows];
  const header = rows.find((r) => r.parentElement?.tagName !== 'TFOOT' && r.cells.length && [...r.cells].every((c) => c.tagName === 'TH'));
  const labels: string[] = [];
  for (const c of header?.cells ?? []) {
    const head = c.cloneNode(true) as HTMLElement;
    head.querySelectorAll('.hint').forEach((h) => h.remove());
    labels.push((head.textContent ?? '').trim());
    for (let i = 1; i < c.colSpan; i++) labels.push('');
  }
  header?.classList.add('m-header');
  for (const row of rows) {
    if (row === header) continue;
    let col = 0;
    [...row.cells].forEach((cell, i) => {
      cell.dataset.label = labels[col] ?? '';
      // cells without a column header (actions, outcome, links) join the title line
      cell.classList.toggle('m-head', i < heads || !cell.dataset.label);
      col += cell.colSpan;
    });
  }
}
export const vStack: Directive<HTMLTableElement, number | undefined> = {
  mounted: (el, binding) => stackLabels(el, binding.value),
  updated: (el, binding) => stackLabels(el, binding.value),
};

/** The first `step` items of a long list; `showAll` lifts the limit (ShowMore renders the button). */
export function useLimit<T>(list: Ref<T[]>, step = 20) {
  const all = ref(false);
  const shown = computed(() => (all.value ? list.value : list.value.slice(0, step)));
  const hidden = computed(() => (all.value ? 0 : Math.max(0, list.value.length - step)));
  return { shown, hidden, total: computed(() => list.value.length), showAll: () => (all.value = true) };
}

/**
 * Long press with a finger (touch pointers only; a mouse keeps the native `title` tooltip): `open` turns on after
 * `ms` without moving and stays on until the next touch anywhere or a scroll. The click that follows a long press is
 * swallowed, so a badge inside a link does not navigate, and the browser's own menu for the press stays shut. Bind
 * `handlers` with `v-on`.
 */
export function useLongPress(ms = 450) {
  const open = ref(false);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let start: { x: number; y: number } | null = null;
  let fired = false;
  const cancel = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const close = () => {
    open.value = false;
    document.removeEventListener('pointerdown', close, true);
    window.removeEventListener('scroll', close, true);
  };
  const handlers = {
    pointerdown(e: PointerEvent) {
      if (e.pointerType !== 'touch') return;
      fired = false;
      start = { x: e.clientX, y: e.clientY };
      cancel();
      timer = setTimeout(() => {
        timer = undefined;
        fired = true;
        open.value = true;
        // the finger is still down: listen for the next touch only from now on
        document.addEventListener('pointerdown', close, true);
        window.addEventListener('scroll', close, true);
      }, ms);
    },
    pointermove(e: PointerEvent) {
      if (timer && start && Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) cancel();
    },
    pointerup: cancel,
    pointercancel: cancel,
    click(e: MouseEvent) {
      if (!fired) return;
      fired = false;
      e.preventDefault();
      e.stopPropagation();
    },
    contextmenu(e: Event) {
      if (fired || timer) e.preventDefault();
    },
  };
  onBeforeUnmount(() => {
    cancel();
    close();
  });
  return { open, handlers, close };
}
