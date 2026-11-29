import { Router } from "express";

import authRoutes from "./auth.routes";
import userRoutes from "./user.routes";
import videoRoutes from "./video.routes";
import commentRoutes from "./comment.routes";
import reactionRoutes from "./reaction.routes";
import categoryRoutes from "./category.routes";
import notificationRoutes from "./notification.routes";

const router = Router();

router.use("/auth", authRoutes);
router.use("/users", userRoutes);
router.use("/videos", videoRoutes);
router.use("/comments", commentRoutes);
router.use("/reactions", reactionRoutes);
router.use("/categories", categoryRoutes);
router.use("/notifications", notificationRoutes);

export default router;