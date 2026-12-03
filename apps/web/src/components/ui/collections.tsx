/** Reuse native scrolling for rails, and present full table fields on phones. */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Chip, EmptyState, IconButton } from "./core";
export function Rail({
  title,
  children,
  empty,
}: {
  title: string;
  children?: ReactNode;
  empty?: string;
}) {
  return (
    <section className="section">
      <h2 className="subhead mb-3">{title}</h2>
      {empty ? (
        <EmptyState>{empty}</EmptyState>
      ) : (
        <div className="rail" tabIndex={0} aria-label={title}>
          {children}
        </div>
      )}
    </section>
  );
}
export function Carousel({ slides }: { slides: ReactNode[] }) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const start = useRef(0);
  const count = slides.length;
  useEffect(() => {
    if (
      paused ||
      count < 2 ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = setInterval(
      () => setIndex((value) => (value + 1) % count),
      6500,
    );
    return () => clearInterval(timer);
  }, [count, paused]);
  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      onTouchStart={(event) => {
        start.current = event.touches[0]?.clientX ?? 0;
        setPaused(true);
      }}
      onTouchEnd={(event) => {
        const move = (event.changedTouches[0]?.clientX ?? 0) - start.current;
        if (count > 1 && Math.abs(move) > 40)
          setIndex((index + count + (move < 0 ? 1 : -1)) % count);
      }}
    >
      {slides[index % Math.max(1, count)]}
      {count > 1 && (
        <div className="absolute bottom-4 right-4 flex gap-2">
          <IconButton
            label="Previous slide"
            onClick={() => setIndex((index + count - 1) % count)}
          >
            ‹
          </IconButton>
          <IconButton
            label="Next slide"
            onClick={() => setIndex((index + 1) % count)}
          >
            ›
          </IconButton>
        </div>
      )}
    </div>
  );
}
export function DataTable({
  columns,
  rows,
}: {
  columns: string[];
  rows: { id: string; cells: ReactNode[] }[];
}) {
  if (!rows.length)
    return <EmptyState>There are no records here yet.</EmptyState>;
  return (
    <>
      <div className="table-cards stack">
        {rows.map((row) => (
          <article key={row.id} className="panel stack">
            {row.cells.map((cell, index) => (
              <div key={columns[index]}>
                <small className="muted">{columns[index]}</small>
                <div>{cell}</div>
              </div>
            ))}
          </article>
        ))}
      </div>
      <div className="overflow-x-auto">
        <table className="data-table table-wide">
          <thead>
            <tr>
              {columns.map((col) => (
                <th scope="col" key={col}>
                  {col}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                {row.cells.map((cell, index) => (
                  <td key={columns[index]}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
export function DiffList({
  moves,
}: {
  moves: {
    matchId: string;
    from: { start: number; resourceId: string };
    to: { start: number; resourceId: string };
  }[];
}) {
  return (
    <div className="stack">
      <Chip>{moves.length} matches moved</Chip>
      {moves.length ? (
        <ul className="stack">
          {moves.map((move) => (
            <li key={move.matchId} className="panel">
              {new Date(move.from.start).toLocaleString("en-IN")} →{" "}
              {new Date(move.to.start).toLocaleString("en-IN")}
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState>No placements need to change.</EmptyState>
      )}
    </div>
  );
}
