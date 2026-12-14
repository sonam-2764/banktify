import "dotenv/config";
import { app } from "./src/app.js";
import connectDB from "./src/config/db.js";

const PORT = process.env.PORT || 3000;

// Start HTTP listener locally and on Render; Vercel imports the default export directly.
if (!process.env.VERCEL) {
    await connectDB();
    app.listen(PORT, () => {
        console.log(`Server is running on port ${PORT}`);
    });
}

export default app;
