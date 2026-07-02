import { Router, type IRouter } from "express";
import healthRouter from "./health";
import storageRouter from "./storage";
import tracksRouter from "./tracks";
import adminRouter from "./admin";
import settingsRouter from "./settings";

const router: IRouter = Router();

router.use(healthRouter);
router.use(storageRouter);
router.use(tracksRouter);
router.use(adminRouter);
router.use(settingsRouter);

export default router;
