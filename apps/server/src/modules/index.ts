/** Mount versioned feature routers in a single composition root. */
import { bookingRoutes, managedBookingRoutes } from "./bookings/routes";
import { Router } from "express";
import { discoveryRoutes } from "./discovery/routes";
import { slotRoutes } from "./slots/routes";
import { authRoutes } from "./auth/routes";
import { organizerRoutes, organizerAdminRoutes } from "./organizers/routes";
import { userRoutes } from "./users/routes";
import { tournamentRoutes } from "./tournaments/routes";
import { blockRoutes } from "./bookings/block-routes";
import { communityRoutes } from "./community/routes";
import { editorialRoutes } from "./editorial/routes";
import { adminRoutes } from "./admin/routes";
import { homeRoutes } from "./home/routes";

export function apiRoutes() {
  const router = Router();
  router.use(discoveryRoutes, slotRoutes);
  router.use(tournamentRoutes, blockRoutes);
  router.use(managedBookingRoutes);
  router.use(communityRoutes, editorialRoutes, homeRoutes);
  router.use("/bookings", bookingRoutes());
  router.use("/auth", authRoutes());
  router.use("/me", userRoutes);
  router.use("/organizers", organizerRoutes);
  router.use("/admin", organizerAdminRoutes, adminRoutes);
  return router;
}
