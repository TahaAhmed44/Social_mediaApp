import { connect } from "mongoose";
import { UserModel } from "./models/user.model";

export const connectDB = async (): Promise<void> => {
  try {
    const result = await connect(process.env.DB_URI as string);
    console.log(result.models);
    await UserModel.syncIndexes();
    console.log("DB is connected 👌✅");
  } catch (error) {
    console.log("Fail to connect on DB ❌");
  }
};

export default connectDB;
