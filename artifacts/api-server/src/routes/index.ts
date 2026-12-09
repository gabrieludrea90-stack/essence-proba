import { Router, type IRouter } from "express";
import healthRouter from "./health";
import settingsRouter from "./settings";
import membersRouter from "./members";
import pantryRouter from "./pantry";
import mealsRouter from "./meals";
import groceryRouter from "./grocery";
import dashboardRouter from "./dashboard";
import kitchenRouter from "./kitchen";

const router: IRouter = Router();

router.use(healthRouter);
router.use(settingsRouter);
router.use(membersRouter);
router.use(pantryRouter);
router.use(mealsRouter);
router.use(groceryRouter);
router.use(dashboardRouter);
router.use(kitchenRouter);

export default router;
