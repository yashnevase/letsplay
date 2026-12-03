/** Guard the advisory cache against duplicate reads and stale fills. */
import { expect, it, vi } from "vitest";
import { createCache } from "./cache";

it("shares one loader when requests miss the same key concurrently", async () => {
  const cache = createCache<number>();
  const load = vi.fn(async () => 42);

  const values = await Promise.all(
    Array.from({ length: 20 }, () => cache.wrap("grid", 3000, load)),
  );

  expect(values).toEqual(Array.from({ length: 20 }, () => 42));
  expect(load).toHaveBeenCalledTimes(1);
});

it("keeps a replacement when the invalidated loader resolves afterward", async () => {
  const cache = createCache<number>();
  let resolveOld!: (value: number) => void;
  const old = new Promise<number>((resolve) => {
    resolveOld = resolve;
  });
  const first = cache.wrap("rail", 3000, () => old);

  cache.del("rail");
  await expect(cache.wrap("rail", 3000, async () => 2)).resolves.toBe(2);
  resolveOld(1);

  await expect(first).resolves.toBe(1);
  expect(cache.get("rail")).toBe(2);
});

it("lets the next request retry when a loader rejects", async () => {
  const cache = createCache<number>();
  const load = vi.fn<() => Promise<number>>();
  load.mockRejectedValueOnce(new Error("read failed")).mockResolvedValueOnce(5);

  await expect(cache.wrap("grid", 3000, load)).rejects.toThrow("read failed");
  await expect(cache.wrap("grid", 3000, load)).resolves.toBe(5);
  expect(load).toHaveBeenCalledTimes(2);
});
