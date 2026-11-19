


import express from "express";
import cookieParser from "cookie-parser";
import authRouter from "./routes/auth.routes.js";




export const app = express();



app.use(express.json());
app.use("/api/auth", authRouter);
app.use(cookieParser())

