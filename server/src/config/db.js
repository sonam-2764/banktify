import mongoose from "mongoose";
import dns from "node:dns";

try {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch (e) {
    // If system prevents overriding DNS, continue with defaults
}

let connectionPromise = null;

/**
 * Connects to MongoDB and caches the in-flight connection promise so
 * serverless (Vercel) invocations reuse warm connections safely.
 */
async function connectDB() {
    if (mongoose.connection.readyState === 1) {
        return mongoose.connection;
    }

    if (!connectionPromise) {
        connectionPromise = mongoose
            .connect(process.env.MONGO_URI)
            .then((conn) => {
                console.log("Server is connected to DB");
                return conn;
            })
            .catch((err) => {
                connectionPromise = null;
                console.error("Database connection failed:");
                console.error(err);
                if (!process.env.VERCEL) {
                    process.exit(1);
                }
                throw err;
            });
    }

    return connectionPromise;
}

export default connectDB;
