


import express from "express";
import cookieParser from "cookie-parser";


//Routes are imported 
import authRouter from "./routes/auth.routes.js";
import accountRouter from "./routes/account.routes.js"
import transactionRoutes from "./routes/transaction.routes.js";



export const app = express();



app.use(express.json());
app.use(cookieParser());


//use Routes
app.use("/api/auth", authRouter);
app.use("/api/accounts", accountRouter);
app.use("/api/transactions", transactionRoutes);
