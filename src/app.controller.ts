// Setup ENV
import { resolve } from "node:path"
import { config } from "dotenv";
config({path:resolve("./config/.env.development")})

// Express and their types
import type { Express, Request, Response } from "express";
import express from "express"

//Third party modules
import cors from "cors"
import helmet from "helmet"
import { rateLimit } from "express-rate-limit"

//Import Sub-routing
import authcontroller from "./modules/auth/auth.controller"
import usercontroller from "./modules/user/user.controller";



import { globalErrorHandling } from "./utils/response/error.response";
import connectDB from "./DB/connection.db";


const limiter = rateLimit({
  windowMs: 60 * 60000,
  limit: 2000,
})

const bootstrap = async (): Promise<void> => {
  const port: number | string = process.env.PORT || 5000;
  const app: Express = express();

  //Third party modules
  app.use(cors(), helmet(), express.json(), limiter);

  //DB
  await connectDB();
  app.get("/", (req: Request, res: Response) => {
    res.json({ message: "Welcome to Backend landing page.❤️✅" });
  });

  app.use("/auth", authcontroller);
  app.use("/user", usercontroller);


  app.all("{/*dummy}", (req: Request, res: Response) => {
    return res.status(404).json({ message: "In-valid routing." });
  });

  app.use(globalErrorHandling);

  app.listen(port, () => {
    console.log(`Server is running on port: ${port}👌`);
  });
};


export default bootstrap
