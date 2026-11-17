

import mongoose from "mongoose";
import dns from "node:dns";


try {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch (e) {
    // If system prevents overriding DNS, continue with defaults
}



async function connectDB() {
    try {
        await mongoose.connect(process.env.MONGO_URI);
        console.log("Server is connected to DB");
    } catch (err) {
        console.error("Database connection failed:");
        console.error(err);
        process.exit(1);
    }
}




export default connectDB;