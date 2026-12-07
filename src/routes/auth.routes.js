

import express from "express";
import { userRegisterController } from "../controllers/auth.controller.js";
import { userLoginController } from "../controllers/auth.controller.js";




const router = express.Router();



router.post("/register", userRegisterController)
router.post("/login",userLoginController )

//logout api
router.post("/logout", userLogoutController);



export default router;

