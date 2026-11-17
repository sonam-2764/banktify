

import express from "express";
import { userRegisterController } from "../controllers/auth.controller";
import authController from "../controllers/auth.controller"




const router = express.Router();



router.post("/register", authController.userRegisterController)



export default router;

