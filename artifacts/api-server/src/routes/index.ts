import { Router, type IRouter } from "express";
import healthRouter from "./health";
import settingsRouter from "./settings";
import membersRouter from "./members";
import pantryRouter from "./pantry";
import mealsRouter from "./meals";
import groceryRouter from "./grocery";
import dashboardRouter from "./dashboard";
import kitchenRouter from "./kitchen";
import planRouter from "./plan";
import pushRouter from "./push";

const router: IRouter = Router();

router.use(healthRouter);
router.use(settingsRouter);
router.use(membersRouter);
router.use(pantryRouter);
router.use(mealsRouter);
router.use(groceryRouter);
router.use(dashboardRouter);
router.use(kitchenRouter);
router.use(planRouter);
router.use(pushRouter);

export default router;
