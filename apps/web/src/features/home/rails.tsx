/** Present the fixed home payload in horizontally scrollable, independently empty rails. */
import { Link } from "react-router-dom";
import { Card, Chip, ProgressBar } from "../../components/ui/core";
import { Rail } from "../../components/ui/collections";
import { formatDay, formatTime, money } from "../../lib/format";
export type VenueCard = {
  id: string;
  name: string;
  slug: string;
  coverUrl: string;
  ratingAvg: number;
  city: { slug: string; name: string };
};
type Tournament = {
  id: string;
  name: string;
  slug: string;
  coverUrl: string;
  startsOn: string;
  maxTeamsCount: number;
  registeredCount: number;
  entryFeePaise: number;
};
export type HomeData = {
  banners: { id: string; title: string; imageUrl: string; linkUrl: string }[];
  tonight: {
    resourceId: string;
    name: string;
    slug: string;
    venue: VenueCard;
    startsAt: string;
    pricePaise: number;
  }[];
  trendingVenues: VenueCard[];
  upcomingTournaments: Tournament[];
  openGames: {
    id: string;
    note: string;
    startsAt: string;
    spotsTotalCount: number;
    spotsFilledCount: number;
    author: { name: string };
  }[];
  pinnedAnnouncements: { id: string; title: string; body: string }[];
  winners?: {
    id: string;
    player: { name: string; username: string };
    tournament: { name: string; slug: string };
  }[];
};
export const venueUrl = (venue: VenueCard) =>
  "/venues/" + venue.city.slug + "/" + venue.slug;
export function HomeRails({ data }: { data: HomeData }) {
  return (
    <>
      <Rail
        title="Tonight near you"
        empty={
          !data.tonight.length
            ? "No evening slots left today. Explore another date."
            : undefined
        }
      >
        {data.tonight.map((item) => (
          <Card key={item.resourceId}>
            <Chip>{formatTime(item.startsAt)}</Chip>
            <h3 className="text-lg font-bold">{item.venue.name}</h3>
            <p className="muted">
              {item.name} · {money(item.pricePaise)}
            </p>
            <Link
              className="button"
              to={
                venueUrl(item.venue) +
                "/" +
                item.slug +
                "?date=" +
                item.startsAt.slice(0, 10)
              }
            >
              Book
            </Link>
          </Card>
        ))}
      </Rail>
      <Rail
        title="Trending venues"
        empty={
          !data.trendingVenues.length
            ? "No venues are available yet."
            : undefined
        }
      >
        {data.trendingVenues.map((item) => (
          <Link key={item.id} to={venueUrl(item)}>
            <Card>
              <img
                className="cover"
                src={item.coverUrl}
                alt=""
                width={480}
                height={270}
                loading="lazy"
              />
              <h3 className="text-lg font-bold">{item.name}</h3>
              <p className="muted">
                {item.city.name}
                {item.ratingAvg > 0 ? ` · ★ ${item.ratingAvg}` : ""}
              </p>
            </Card>
          </Link>
        ))}
      </Rail>
      <Rail
        title="Upcoming tournaments"
        empty={
          !data.upcomingTournaments.length
            ? "No upcoming tournaments. Host the first one."
            : undefined
        }
      >
        {data.upcomingTournaments.map((item) => (
          <Link key={item.id} to={"/tournaments/" + item.slug}>
            <Card>
              <img
                className="cover"
                src={item.coverUrl || "/images/demo-court.svg"}
                alt=""
                width={480}
                height={270}
                loading="lazy"
              />
              <h3 className="text-lg font-bold">{item.name}</h3>
              <p className="muted">
                {formatDay(item.startsOn)} ·{" "}
                {item.entryFeePaise ? money(item.entryFeePaise) : "Free"}
              </p>
              <ProgressBar
                value={item.registeredCount}
                max={item.maxTeamsCount}
              />
              <p>
                {item.registeredCount}/{item.maxTeamsCount} teams
              </p>
            </Card>
          </Link>
        ))}
      </Rail>
      <Rail
        title="Looking for players"
        empty={
          !data.openGames.length
            ? "No open games yet. Start one in Find players."
            : undefined
        }
      >
        {data.openGames.map((game) => (
          <Card key={game.id}>
            <Chip>
              {game.spotsTotalCount - game.spotsFilledCount} spots left
            </Chip>
            <h3 className="text-lg font-bold">{game.note}</h3>
            <p className="muted">
              {game.author.name} · {formatDay(game.startsAt)}
            </p>
            <Link className="button" to={"/find-players?game=" + game.id}>
              Ask to join
            </Link>
          </Card>
        ))}
      </Rail>
      <Rail
        title="Winners wall"
        empty={
          !data.winners?.length
            ? "Tournament winners will appear here."
            : undefined
        }
      >
        {data.winners?.map((win) => (
          <Link key={win.id} to={"/players/" + win.player.username}>
            <Card>
              <Chip>Tournament winner</Chip>
              <h3 className="font-bold">{win.player.name}</h3>
              <p>{win.tournament.name}</p>
            </Card>
          </Link>
        ))}
      </Rail>
    </>
  );
}
