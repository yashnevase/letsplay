/** Index only implemented public pages whose underlying catalog records are visible. */
import {
  findLanding,
  findResource,
  findVenue,
} from "../modules/discovery/service";
import { slug } from "../modules/discovery/schema";
import { absolute, type Head } from "./head";

const context = "https://schema.org";
const description =
  "Find sports venues and check court availability on LetsPlay.";
const hidden = { title: "LetsPlay", description, noindex: true };
const missing = {
  title: "Page not found | LetsPlay",
  description,
  noindex: true,
  missing: true,
};
const privateRoute =
  /^\/(admin|account|checkout|reset-password|verify-email)(?:\/|$)/i;

function venueMetadata(
  record: NonNullable<Awaited<ReturnType<typeof findVenue>>>,
  path: string,
): Head {
  return {
    title: `${record.name} | LetsPlay`,
    description: record.description || description,
    path,
    image: record.coverUrl,
    structured: {
      "@context": context,
      "@type": "SportsActivityLocation",
      name: record.name,
      url: absolute(path),
      address: {
        "@type": "PostalAddress",
        streetAddress: record.address,
        addressLocality: record.city.name,
      },
    },
  };
}

async function catalog(parts: string[]): Promise<Head> {
  const [kind, city, venue, resource] = parts;
  if (kind !== "venues" || !city || !venue) return missing;
  if (parts.length === 3) {
    const record = await findVenue(city, venue);
    return record
      ? venueMetadata(record, `/venues/${record.city.slug}/${record.slug}`)
      : missing;
  }
  if (resource && parts.length === 4) {
    const record = await findResource(city, venue, resource);
    if (!record) return missing;
    const parent = `/venues/${record.venue.city.slug}/${record.venue.slug}`;
    const path = parent + "/" + record.slug;
    return {
      path,
      title: `${record.name} at ${record.venue.name} | LetsPlay`,
      description: `See available ${record.sport.name} slots at ${record.venue.name}.`,
      image: record.venue.coverUrl,
      structured: {
        "@context": context,
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: "LetsPlay",
            item: absolute("/"),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: record.venue.name,
            item: absolute(parent),
          },
          {
            "@type": "ListItem",
            position: 3,
            name: record.name,
            item: absolute(path),
          },
        ],
      },
    };
  }
  return missing;
}

export async function metadata(path: string): Promise<Head> {
  if (privateRoute.test(path)) return hidden;
  if (path === "/")
    return {
      title: "LetsPlay | Find sports venues near you",
      description,
      path,
      structured: {
        "@context": context,
        "@type": "WebSite",
        name: "LetsPlay",
        url: absolute(path),
      },
    };
  if (/^\/venues\/?$/.test(path))
    return {
      title: "Explore venues | LetsPlay",
      description,
      path: "/venues",
      structured: {
        "@context": context,
        "@type": "CollectionPage",
        name: "Explore venues",
        url: absolute("/venues"),
      },
    };
  const parts = path.replace(/^\/|\/$/g, "").split("/");
  if (!parts.every((part) => slug.safeParse(part).success)) return missing;
  const [kind, sport, city] = parts;
  if (kind === "play" && sport && city && parts.length === 3) {
    const record = await findLanding(sport, city);
    if (!record) return missing;
    const title = `${record.sport.name} venues in ${record.city.name}`;
    const landingPath = `/play/${record.sport.slug}/${record.city.slug}`;
    return {
      title: title + " | LetsPlay",
      description: `Browse ${title} and check available slots.`,
      path: landingPath,
      structured: {
        "@context": context,
        "@type": "CollectionPage",
        name: title,
        url: absolute(landingPath),
      },
    };
  }
  return catalog(parts);
}
