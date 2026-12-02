/** Index blackout intervals once before checking a dense court grid. */
import type { Window } from "./types";

export function mergeWindows(windows: readonly Window[]) {
  const merged: Window[] = [];
  for (const window of [...windows].sort((a, b) => a.start - b.start)) {
    const previous = merged.at(-1);
    if (previous && previous.end >= window.start)
      previous.end = Math.max(previous.end, window.end);
    else merged.push({ ...window });
  }
  return merged;
}

/** Query a sorted, merged interval list using half-open boundaries. */
export function meetsBlackout(windows: readonly Window[], requested: Window) {
  let low = 0;
  let high = windows.length;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (windows[middle]!.end <= requested.start) low = middle + 1;
    else high = middle;
  }
  return low < windows.length && windows[low]!.start < requested.end;
}
