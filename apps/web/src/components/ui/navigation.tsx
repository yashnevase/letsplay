/** Keep primary navigation usable at both phone and desktop widths. */
import { Link, NavLink } from "react-router-dom";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BottomSheet } from "./overlays";
import { Button, IconButton, QueryState } from "./core";
import { apiGet } from "../../lib/api";
const links = [
  ["/", "Home", "⌂"],
  ["/explore", "Explore", "⌕"],
  ["/tournaments", "Tournaments", "◇"],
  ["/find-players", "Play", "◎"],
  ["/account", "Me", "◉"],
];
export function BottomTabBar() {
  return (
    <nav className="tabs" aria-label="Mobile navigation">
      {links.map(([path, label, icon]) => (
        <NavLink key={path} to={path!} end={path === "/"}>
          <span aria-hidden="true">{icon}</span>
          {label}
        </NavLink>
      ))}
    </nav>
  );
}
function CityPicker() {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState(
    () => sessionStorage.getItem("letsplay:city") ?? "Choose city",
  );
  const cities = useQuery({
    queryKey: ["navigation-cities"],
    enabled: open,
    queryFn: ({ signal }) =>
      apiGet<{ id: string; name: string; slug: string }[]>(
        "/api/v1/cities?limit=50",
        signal,
      ),
  });
  return (
    <>
      <Button onClick={() => setOpen(true)} aria-label="Choose city">
        ⌖ {label}
      </Button>
      <BottomSheet
        open={open}
        title="Choose a city"
        onClose={() => setOpen(false)}
      >
        <QueryState
          query={cities}
          empty={!cities.data?.length ? "No active cities yet." : undefined}
        >
          <div className="stack">
            {cities.data?.map((city) => (
              <Link
                key={city.id}
                to={"/explore?city=" + city.slug}
                className="button"
                onClick={() => {
                  sessionStorage.setItem("letsplay:city", city.name);
                  setLabel(city.name);
                  setOpen(false);
                }}
              >
                {city.name}
              </Link>
            ))}
          </div>
        </QueryState>
      </BottomSheet>
    </>
  );
}
export function TopNav() {
  return (
    <header className="nav">
      <div className="shell flex min-h-16 items-center justify-between gap-3">
        <Link className="brand" to="/">
          Lets<span style={{ color: "var(--accent)" }}>Play</span>
        </Link>
        <nav
          className="wide-nav nav-links items-center gap-1"
          aria-label="Primary navigation"
        >
          {links.map(([path, label]) => (
            <NavLink key={path} to={path!} end={path === "/"}>
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <CityPicker />
          <Link className="button" aria-label="Search venues" to="/explore">
            ⌕
          </Link>
        </div>
      </div>
    </header>
  );
}
export function AdminTopBar({
  links,
}: {
  links: { path: string; label: string }[];
}) {
  const [open, setOpen] = useState(false);
  const menu = links.map((link) => (
    <NavLink
      key={link.path}
      end={link.path === "/admin"}
      onClick={() => setOpen(false)}
      to={link.path}
    >
      {link.label}
    </NavLink>
  ));
  return (
    <header className="nav">
      <div className="shell flex min-h-16 items-center justify-between gap-3">
        <Link to="/admin" className="brand">
          LetsPlay Admin
        </Link>
        <nav
          className="wide-nav nav-links flex-wrap"
          aria-label="Admin navigation"
        >
          {menu}
        </nav>
        <div className="sm:hidden">
          <IconButton label="Open admin menu" onClick={() => setOpen(true)}>
            ☰
          </IconButton>
        </div>
        <Link to="/" className="button">
          Back to LetsPlay
        </Link>
      </div>
      <BottomSheet
        open={open}
        onClose={() => setOpen(false)}
        title="Admin navigation"
      >
        <nav className="nav-links stack">{menu}</nav>
      </BottomSheet>
    </header>
  );
}
