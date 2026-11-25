import express from "express";
import { authMiddleware } from "../middleware/auth.middleware.js";
import { createAccountController } from "../controllers/account.controller.js";
const router = express.Router();


//creating an api
router.post("/",authMiddleware,createAccountController)

export default router;
//we can use export const router = express.Router(); but then we need to import it with curly braces 
//import {router} from "./routes/account.routes.js";