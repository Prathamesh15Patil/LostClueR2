import app from "./src/app.js";
import connectDb from "./src/db/db.js";

connectDb();

app.listen(process.env.PORT, () => {
  console.log(`Server is running on port ${process.env.PORT}`);
});
