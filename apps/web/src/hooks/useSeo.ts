/** Update navigational metadata when the client changes public routes. */
import { useEffect } from "react";
import { useLocation } from "react-router-dom";
export function useSeo(title: string, description: string) {
  const { pathname } = useLocation();
  useEffect(() => {
    document.title = title === "LetsPlay" ? title : title + " | LetsPlay";
    const descriptionTag =
      document.querySelector('meta[name="description"]') ??
      document.head.appendChild(document.createElement("meta"));
    descriptionTag.setAttribute("name", "description");
    descriptionTag.setAttribute("content", description);
    const canonical =
      document.querySelector('link[rel="canonical"]') ??
      document.head.appendChild(document.createElement("link"));
    canonical.setAttribute("rel", "canonical");
    canonical.setAttribute(
      "href",
      new URL(pathname, window.location.origin).href,
    );
  }, [title, description, pathname]);
}
