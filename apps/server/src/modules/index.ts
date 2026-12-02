/** Mount versioned feature routers in a single composition root. */
import { bookingRoutes } from "./bookings/routes";
import { Router } from "express";
import { discoveryRoutes } from "./discovery/routes";
import { slotRoutes } from "./slots/routes";
import { authRoutes } from "./auth/routes";
import { organizerRoutes, organizerAdminRoutes } from "./organizers/routes";
import { userRoutes } from "./users/routes";
import { tournamentRoutes } from "./tournaments/routes";
import { blockRoutes } from "./bookings/block-routes";

export function apiRoutes() {
  const router = Router();
  router.use(discoveryRoutes, slotRoutes);
  router.use(tournamentRoutes, blockRoutes);
  router.use("/bookings", bookingRoutes());
  router.use("/auth", authRoutes());
  router.use("/me", userRoutes);
  router.use("/organizers", organizerRoutes);
  router.use("/admin", organizerAdminRoutes);
  return router;
}
