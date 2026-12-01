import express from "express";
import { authMiddleware } from "../middleware/auth.middleware.js";
import { createAccountController, getUserAccountController, getAccountBalanceController } from "../controllers/account.controller.js";
const router = express.Router();


//creating an api
router.post("/",authMiddleware,createAccountController)


router.get("/", authMiddleware, getUserAccountController)



router.get("/balance/:accountId", authMiddleware, getAccountBalanceController)

export default router;
//we can use export const router = express.Router(); but then we need to import it with curly braces 
//import {router} from "./routes/account.routes.js";