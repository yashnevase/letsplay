/** Share browse-first navigation without requiring an account. */
import { Outlet, Link } from "react-router-dom";
import { BottomTabBar, TopNav } from "../components/ui/navigation";
export function Component() {
  return (
    <>
      <TopNav />
      <div className="public-main">
        <Outlet />
        <footer className="shell py-8 flex flex-wrap justify-between gap-4">
          <Link to="/" className="brand">
            LetsPlay
          </Link>
          <Link to="/announcements" className="button">
            Announcements
          </Link>
        </footer>
      </div>
      <BottomTabBar />
    </>
  );
}
