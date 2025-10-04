// Setup ENV
import { resolve } from "node:path";
import { config } from "dotenv";
config({ path: resolve("./config/.env.development") });

// Express and their types
import type { Express, Request, Response } from "express";
import express from "express";

//Third party modules
import cors from "cors";
import helmet from "helmet";
import { rateLimit } from "express-rate-limit";

//Import Sub-routing
// import authController from "./modules/auth/auth.controller";
// import userController from "./modules/user/user.controller";

import { authRouter, userRouter, postRouter } from "./modules";

//Helper methods
import {
  BadRequestException,
  globalErrorHandling,
} from "./utils/response/error.response";
import connectDB from "./DB/connection.db";
import { createGetPreSignedLink, getFile } from "./utils/multer/s3.config";
import { promisify } from "node:util";
import { pipeline } from "node:stream";
const createS3WriteStreamPipe = promisify(pipeline);

const limiter = rateLimit({
  windowMs: 60 * 60000,
  limit: 2000,
});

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

  app.use("/auth", authRouter);
  app.use("/user", userRouter);
  app.use("/post", postRouter);

  //test s3
  // app.get("/test", async (req: Request, res: Response) => {
  //   // const { Key } = req.query as { Key: string };

  //   // const result = await deleteFiles({
  //   //   urls: [
  //   //     "SOCIAL_APP/users/68c56697959c577f683024ac/58c17017-1467-4415-9a50-04825abd0d3e_PreSignedUrl_Screenshot (1).png",
  //   //     "SOCIAL_APP/users/68c56697959c577f683024ac/e8d1f746-3f12-4601-ab5a-207570bb0eed_PreSignedUrl_Screenshot (1).png",
  //   //   ],
  //   // });

  //   // const result = await listDirectoryFiles({
  //   //   path: "users/68c56697959c577f683024ac",
  //   // });
  //   // if (!result?.Contents?.length) {
  //   //   throw new BadRequestException("empty directory.");
  //   // }
  //   // const urls: string[] = result.Contents.map((file) => {
  //   //   return file.Key as string;
  //   // });
  //   // await deleteFiles({ urls });
  //   await deleteFileByPrefix({ path: "users/68c56697959c577f683024ac" });
  //   return res.json({ message: "Done" });
  // });

  //Get asset form S3

  app.get(
    "/upload/pre-signed/*path",
    async (req: Request, res: Response): Promise<Response> => {
      const { downloadName, download } = req.query as {
        downloadName?: string;
        download: string;
      };
      const { path } = req.params as unknown as { path: string[] };
      const Key = path.join("/");
      const url = await createGetPreSignedLink({
        Key,
        download,
        downloadName: downloadName as string,
      });
      return res.json({ message: "Done", data: { url } });
    },
  );

  app.get(
    "/upload/*path",
    async (req: Request, res: Response): Promise<void> => {
      const { downloadName, download = "false" } = req.query as {
        download?: string;
        downloadName?: string;
      };
      const { path } = req.params as unknown as { path: string[] };
      const Key = path.join("/");
      const s3Response = await getFile({ Key });
      console.log(s3Response.Body);
      if (!s3Response?.Body) {
        throw new BadRequestException("Fail to fetch this asset.");
      }
      res.setHeader(
        "Content-type",
        `${s3Response.ContentType || "application/octet-stream"}`,
      );
      console.log(s3Response.ContentType);
      if (download === "true") {
        res.setHeader(
          "Content-Disposition",
          `attachment; filename="${downloadName || Key.split("/").pop()}"`,
        );
      }

      return await createS3WriteStreamPipe(
        s3Response.Body as NodeJS.ReadableStream,
        res,
      );
    },
  );

  //Hooks
  // async function test() {
  //   const userModel = new UserRepository(UserModel);
  //   try {
  //     // const createUser = new UserModel({
  //     //   userName: "Taha ssAhmed",
  //     //   email: `${Date.now()}@gmail.com`,
  //     //   password: "545as4d6as5da",
  //     //   gender: GenderEnum.female,
  //     // });
  //     // await createUser.save();
  //     const users = await userModel.insertMany({
  //       data: [
  //         {
  //           userName: "Taha ssAhmed",
  //           email: `${Date.now()}@gmail.com`,
  //           password: "545as4d6as5da",
  //           gender: GenderEnum.female,
  //         },
  //       ],
  //     });
  //     // const user = await userModel.updateOne({
  //     //   filter: { _id: "68da602f4c88f9c17abd026f" },
  //     //   update: { freezedAt: new Date() },
  //     // });
  //     console.log({ result: users });
  //   } catch (error) {
  //     console.log(error);
  //   }
  // }
  // test();

  app.all("{/*dummy}", (req: Request, res: Response) => {
    return res.status(404).json({ message: "In-valid routing." });
  });

  app.use(globalErrorHandling);

  app.listen(port, () => {
    console.log(`Server is running on port: ${port}👌`);
  });
};

export default bootstrap;
