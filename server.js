import dotenv from "dotenv";
import { app } from "./src/app.js";
import connectDB from "./src/config/db.js";



dotenv.config();

await connectDB()

app.listen(3000, () => {
    console.log(`Server is running on port 3000`);
});

//other way
// connectDB()
//   .then(() => {
//     app.listen(3000, () => {
//       console.log(`Server is running on port 3000`);
//     });
//   })
//   .catch((err) => {
//     console.error("Failed to start server:", err);
//   });


