/** Browse fixed rails before signing in or choosing a court. */
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { Carousel } from "../components/ui/collections";
import { QueryState } from "../components/ui/core";
import { SearchCapsule } from "../features/home/SearchCapsule";
import { HomeRails, type HomeData } from "../features/home/rails";
import { useSeo } from "../hooks/useSeo";
import { apiGet } from "../lib/api";
export function Component() {
  useSeo("LetsPlay", "Find a court, join a game, or enter a tournament.");
  const home = useQuery({
    queryKey: ["home"],
    queryFn: ({ signal }) => apiGet<HomeData>("/api/v1/home", signal),
  });
  const slides = [
    {
      id: "hero",
      title: "Your next game starts here.",
      imageUrl: "/images/home-court.jpg",
      linkUrl: "/explore",
    },
    ...(home.data?.banners ?? []),
  ];
  return (
    <main className="shell page stack">
      <h1 className="sr-only">LetsPlay</h1>
      {home.data?.pinnedAnnouncements[0] && (
        <Link className="panel py-3" to="/announcements">
          <strong>{home.data.pinnedAnnouncements[0].title}</strong>{" "}
          <span className="muted">{home.data.pinnedAnnouncements[0].body}</span>
        </Link>
      )}
      <Carousel
        slides={slides.map((slide) => (
          <section key={slide.id} className="hero">
            <img src={slide.imageUrl} alt="" width={1440} height={810} />
            <div className="stack max-w-2xl">
              <h2 className="headline">{slide.title}</h2>
              <p className="max-w-md text-lg">
                Book a court, enter a tournament, or find someone to play with.
              </p>
              <Link
                to={slide.linkUrl}
                className="button w-fit text-[var(--accent)]"
              >
                {slide.id === "hero" ? "Explore venues" : "View details"}
              </Link>
            </div>
          </section>
        ))}
      />
      <SearchCapsule />
      <QueryState query={home}>
        {home.data && <HomeRails data={home.data} />}
      </QueryState>
      <section className="panel flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="subhead">Host with us</h2>
          <p className="muted">Run tournaments and manage your courts.</p>
        </div>
        <Link className="button primary" to="/organizer/apply">
          Become an organizer
        </Link>
      </section>
    </main>
  );
}
