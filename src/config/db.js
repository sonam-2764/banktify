import mongoose from "mongoose";
import dns from "node:dns";


try {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
} catch (e) {
    // If system prevents overriding DNS, continue with defaults
}



async function connectDB(){
    await mongoose.connect(process.env.MONGO_URI)
    .then(()=> {
        console.log("server is connected to DB")
    }) 
    .catch((err) => {
        console.log("error connecting to DB")
        process.exit(1);
    })
}



export default connectDB;