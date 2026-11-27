import { Router } from "express";
import { authMiddleware } from "../middleware/auth.middleware.js";
//import transactionController from "../controllers/transaction.controller.js"
import createTransaction from "../controllers/transaction.controller.js";


const transactionRoutes = Router();

//creating an api
transactionRoutes.post("/", authMiddleware, createTransaction)



export default transactionRoutes;