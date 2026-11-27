import { Router } from "express";
import { authMiddleware } from "../middleware/auth.middleware";



const transactionRoutes = Router();

//creating an api
transactionRoutes.post("/", authMiddleware)



export default transactionRoutes;