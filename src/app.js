


import express from "express";
import cookieParser from "cookie-parser";
import path from "node:path";
import { fileURLToPath } from "node:url";


//Routes are imported 
import authRouter from "./routes/auth.routes.js";
import accountRouter from "./routes/account.routes.js"
import transactionRoutes from "./routes/transaction.routes.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const app = express();



app.use(express.json());
app.use(cookieParser());
app.use(express.static(path.join(__dirname, "../public")));


//use Routes
app.use("/api/auth", authRouter);
app.use("/api/accounts", accountRouter);
app.use("/api/transactions", transactionRoutes);
