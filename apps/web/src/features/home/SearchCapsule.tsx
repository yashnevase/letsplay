/** Send guests to discovery with their chosen sport, city and date. */
import { useQuery } from "@tanstack/react-query";
import { useNavigate, Link } from "react-router-dom";
import { apiGet } from "../../lib/api";
import { Button, QueryState } from "../../components/ui/core";
type Reference = { id: string; slug: string; name: string };
export function SearchCapsule() {
  const navigate = useNavigate();
  const references = useQuery({
    queryKey: ["home-options"],
    queryFn: async ({ signal }) => {
      const [sports, cities] = await Promise.all([
        apiGet<Reference[]>("/api/v1/sports", signal),
        apiGet<Reference[]>("/api/v1/cities", signal),
      ]);
      return { sports, cities };
    },
  });
  return (
    <div className="panel mt-4">
      <QueryState query={references}>
        <form
          className="grid gap-3 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end"
          onSubmit={(event) => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            const search = new URLSearchParams();
            for (const key of ["sport", "city", "date"]) {
              const value = values.get(key);
              if (value) search.set(key, String(value));
            }
            navigate("/explore?" + search);
          }}
        >
          <label className="field">
            Sport
            <select name="sport">
              <option value="">All sports</option>
              {references.data?.sports.map((item) => (
                <option key={item.id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            City
            <select name="city">
              <option value="">All cities</option>
              {references.data?.cities.map((item) => (
                <option key={item.id} value={item.slug}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Date
            <input name="date" type="date" />
          </label>
          <Button className="primary">Find courts</Button>
        </form>
        <div className="mt-4 flex flex-wrap gap-2">
          {references.data?.sports.map((item) => (
            <Link
              className="chip"
              key={item.id}
              to={"/explore?sport=" + item.slug}
            >
              {item.name}
            </Link>
          ))}
        </div>
      </QueryState>
    </div>
  );
}
