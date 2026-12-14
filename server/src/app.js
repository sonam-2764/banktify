import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import connectDB from "./config/db.js";

// Routes
import authRouter from "./routes/auth.routes.js";
import accountRouter from "./routes/account.routes.js";
import transactionRoutes from "./routes/transaction.routes.js";

export const app = express();

const configuredOrigins = (process.env.CLIENT_URL || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

const defaultDevOrigins = ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:3000"];
const allowedOrigins = new Set([...configuredOrigins, ...defaultDevOrigins]);

app.use(
    cors({
        origin(origin, callback) {
            if (!origin || allowedOrigins.has(origin)) {
                return callback(null, true);
            }
            return callback(new Error(`Origin ${origin} not allowed by CORS`));
        },
        credentials: true,
    })
);

app.use(express.json());
app.use(cookieParser());

// Health check for Vercel / Render deployments
app.get("/", (req, res) => {
    res.status(200).json({
        status: "ok",
        service: "Banktify API",
    });
});


// Ensure MongoDB connection is ready for serverless requests before hitting routes
app.use("/api", async (req, res, next) => {
    try {
        await connectDB();
        next();
    } catch (error) {
        res.status(500).json({
            message: "Database connection unavailable",
        });
    }
});

// API Routes
app.use("/api/auth", authRouter);
app.use("/api/accounts", accountRouter);
app.use("/api/transactions", transactionRoutes);
