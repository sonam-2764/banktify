


import dotenv from "dotenv";
import { app } from "./src/app.js";
import connectDB from "./src/config/db.js";



dotenv.config();
const PORT = process.env.PORT || 5000;


// first connect to the db and then start the server
await connectDB();


// starting the server at the port that was in .env variable
app.listen(3000, () => {
    console.log(`Server is running on port 3000`);
});



//  ------------------  other way of first connecting to the db and then starting the server  ------------------  //
/*
connectDB()
  .then(() => {
    app.listen(3000, () => {
      console.log(`Server is running on port 3000`);
    });
  })
  .catch((err) => {
    console.error("Failed to start server:", err);
});
*/


