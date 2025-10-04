import { HydratedDocument, model, models, Schema, Types } from "mongoose";

import { generateHash } from "../../utils/security/hash.security";
import { emailEvent } from "../../utils/email/email.event";

export enum GenderEnum {
  male = "male",
  female = "female",
}

export enum RoleEnum {
  user = "user",
  admin = "admin",
}

export enum providerEnum {
  google = "google",
  system = "system",
}

export interface IUser {
  _id: Types.ObjectId;

  firstName: string;
  lastName: string;
  userName?: string;
  slug: string;

  email: string;
  confirmEmailOtp?: string;
  confirmedAt?: Date;

  password: string;
  resetPasswordOtp?: string;
  changeCredentialsTime?: Date;

  phone?: string;
  address?: string;
  profileImage?: string;
  temProfileImage?: string;

  coverImages?: string[];

  gender: GenderEnum;
  role: RoleEnum;
  provider: providerEnum;
  freezedAt?: Date;
  freezedBy?: Types.ObjectId;

  restoredAt?: Date;
  restoredBy?: Types.ObjectId;

  createdAt: Date;
  updatedAt?: Date;
}

const userSchema = new Schema<IUser>(
  {
    firstName: { type: String, required: true, minlength: 2, mixlength: 25 },
    lastName: { type: String, required: true, minlength: 2, mixlength: 25 },
    slug: { type: String, required: true, minlength: 5, mixlength: 51 },

    email: { type: String, required: true, unique: true },
    confirmEmailOtp: String,
    confirmedAt: Date,

    password: {
      type: String,
      required: function () {
        return this.provider === providerEnum.google ? false : true;
      },
    },
    resetPasswordOtp: String,
    changeCredentialsTime: Date,

    phone: String,
    address: String,
    profileImage: String,
    temProfileImage: String,
    coverImages: [String],

    gender: { type: String, enum: GenderEnum, default: GenderEnum.male },
    role: { type: String, enum: RoleEnum, default: RoleEnum.user },
    provider: {
      type: String,
      enum: providerEnum,
      default: providerEnum.system,
    },

    freezedAt: Date,
    freezedBy: { type: Schema.Types.ObjectId, ref: "User" },

    restoredAt: Date,
    restoredBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  {
    timestamps: true,
    strictQuery: true, // if it's true will ignore any query filters out of the Schema --- false will take to the MongoDB
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

userSchema
  .virtual("userName")
  .set(function (value: string) {
    const [firstName, lastName] = value.split(" ") || [];
    this.set({ firstName, lastName, slug: value.replaceAll(/\s+/g, "-") });
  })
  .get(function () {
    return this.firstName + " " + this.lastName;
  });

// userSchema.pre(["findOneAndUpdate", "updateOne"], async function (next) {
//   const query = this.getQuery();
//   const update = this.getUpdate() as UpdateQuery<HUserDocument>;
//   if (update.freezedAt) {
//     this.setUpdate({ ...update, changeCredentialsTime: new Date() });
//   }
//   console.log({ query, update });
// });

// userSchema.post(["findOneAndUpdate", "updateOne"], async function (doc, next) {
//   const query = this.getQuery();
//   const update = this.getUpdate() as UpdateQuery<HUserDocument>;
//   console.log("**************************************************");
//   if (update["$set"].changeCredentialsTime) {
//     const tokenModel = new TokenRepository(TokenModel);
//     await tokenModel.deleteMany({ filter: { userId: query._id } });
//   }
//   console.log({ query, update: update.$set.changeCredentialsTime });

//   console.log("**************************************************");

//   console.log({ query, update: update["$set"].changeCredentialsTime });
// });

// userSchema.pre(["findOne", "find"], function (next) {
//   const query = this.getQuery();
//   console.log({ this: this, query, options: this.getOptions() });

//   if (query.paranoid === false) {
//     this.setQuery({ ...query }); // return all users even if they are soft-deleted
//   } else {
//     this.setQuery({ ...query, freezedAt: { $exists: false } }); // return users that are not soft-deleted
//   }
//   console.log({ fQ: this.getQuery() });

//   next();
// });

// userSchema.pre("save", function (next) {
//   console.log({ pre_save: this });
//   next()
// });

// userSchema.post("save", function (doc, next) {
//   console.log({ post_save: doc, this: this });
// });

// userSchema.pre(
//   "save",
//   async function (this: HUserDocument & { wasNew: boolean }, next) {
//     this.wasNew = this.isNew || this.isModified("email");
//     console.log({
//       pre_save: this,
//       password: this.isModified("password"),
//       modifiedPaths: this.modifiedPaths(),
//       new: this.isNew,
//     });
//     if (this.isModified("password")) {
//       this.password = await generateHash(this.password);
//     }
//     next();
//   },
// );

// userSchema.post("save", function (doc, next) {
//   const that = this as HUserDocument & { wasNew: boolean };
//   console.log({ post_save: this, new: that.wasNew });
//   if (that.wasNew) {
//     emailEvent.emit("confirmEmail", { to: this.email, otp: 252369 });
//   }
//   next();
// });

// userSchema.pre(["findOneAndUpdate", "updateOne"], async function (next) {
//   const query = this.getQuery();
//   const update = this.getUpdate() as UpdateQuery<HUserDocument>;
//   if (update.freezedAt) {
//     this.setUpdate({ ...update, changeCredentialsTime: new Date() });
//   }
//   console.log({ query, update });
// });

// userSchema.post(["deleteOne", "findOneAndDelete"], async function (doc, next) {
//   const query = this.getQuery();

//   console.log("**************************************************");
//   const tokenModel = new TokenRepository(TokenModel);
//   await tokenModel.deleteMany({ filter: { userId: query._id } });

//   console.log({ query });
// });

// userSchema.pre("insertMany", async function (next, docs) {
//   console.log({ this: this, docs });
// });

//Hashing password & Email-OTP
userSchema.pre(
  "save",
  async function (
    this: HUserDocument & { wasNew: boolean; confirmEmailPlainOtp?: string },
    next,
  ) {
    this.wasNew = this.isNew;
    if (this.isModified("password")) {
      this.password = await generateHash(this.password);
    }
    if (this.isModified("confirmEmailOtp")) {
      this.confirmEmailPlainOtp = this.confirmEmailOtp as string;
      this.confirmEmailOtp = await generateHash(this.confirmEmailOtp as string);
    }
    next();
  },
);

//Send confirm-email
userSchema.post("save", async function (doc, next) {
  const that = this as HUserDocument & {
    wasNew: boolean;
    confirmEmailPlainOtp?: string;
  };
  console.log({ doc, that: that });

  if (that.wasNew && that.confirmEmailPlainOtp) {
    emailEvent.emit("confirmEmail", {
      to: this.email,
      otp: that.confirmEmailPlainOtp,
    });
  }
  next();
});

userSchema.pre(["find", "findOne"], function (next) {
  const query = this.getQuery();
  if (query.paranoid === false) {
    this.setQuery({ ...query });
  } else {
    this.setQuery({ ...query, freezedAt: { $exists: false } });
  }
  next();
});

export const UserModel = models.User || model<IUser>("User", userSchema);
export type HUserDocument = HydratedDocument<IUser>;
