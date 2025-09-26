import type { Request, Response } from "express";
import {
  IConfirmEmailBodyInputsDTO,
  IGmail,
  ILoginBodyInputsDTO,
  IResetForgotPasswordCodeBodyInputsDTO,
  ISendForgotPasswordCodeBodyInputsDTO,
  ISignupBodyInputsDTO,
  IVerifyForgotPasswordCodeBodyInputsDTO,
} from "./auth.dto";
import { providerEnum, UserModel } from "../../DB/models/user.model";
import { UserRepository } from "../../DB/repository/user.repository";
import {
  BadRequestException,
  conflictException,
  NotFoundException,
} from "../../utils/response/error.response";
import { compareHash, generateHash } from "../../utils/security/hash.security";
import { emailEvent } from "../../utils/email/email.event";
import { generateNumberOtp } from "../../utils/security/otp";
import { createLoginCredentials } from "../../utils/security/token.security";
import { OAuth2Client, type TokenPayload } from "google-auth-library";
import { successResponse } from "../../utils/response/success.response";
import { ILoginResponse, ISignupResponse } from "./auth.entities";

class AuthenticationService {
  private userModel = new UserRepository(UserModel);
  constructor() {}

  private async verifyGmailAccount(idToken: string): Promise<TokenPayload> {
    const client = new OAuth2Client();
    const ticket = await client.verifyIdToken({
      idToken,
      audience: process.env.WEB_CLIENT_IDS?.split(",") || [],
    });
    const payload = ticket.getPayload();
    if (!payload?.email_verified) {
      throw new BadRequestException("fail to verify this google account.");
    }
    return payload;
  }
  //Google service
  loginWithGmail = async (req: Request, res: Response): Promise<Response> => {
    const { idToken }: IGmail = req.body;
    const { email } = await this.verifyGmailAccount(idToken);
    const user = await this.userModel.findOne({
      filter: {
        email,
        provider: providerEnum.google,
      },
    });

    if (!user) {
      throw new NotFoundException(
        "Not register account or with another provider.",
      );
    }

    const credentials = await createLoginCredentials(user);

    return successResponse<ILoginResponse>({ res, data: { credentials } });
  };

  signupWithGmail = async (req: Request, res: Response): Promise<Response> => {
    const { idToken }: IGmail = req.body;
    const { email, family_name, name, picture, given_name } =
      await this.verifyGmailAccount(idToken);
    const user = await this.userModel.findOne({
      filter: {
        email,
      },
    });

    if (user) {
      if (user.provider === providerEnum.google) {
        return await this.loginWithGmail(req, res);
      }
      throw new conflictException(
        `Email exist with another provider: ${user.provider}`,
      );
    }
    const [newUser] =
      (await this.userModel.create({
        data: [
          {
            email: email as string,
            userName: name as string,
            firstName: given_name as string,
            lastName: family_name as string,
            profileImage: picture as string,
            confirmedAt: new Date(),
            provider: providerEnum.google,
          },
        ],
      })) || [];
    if (!newUser) {
      throw new BadRequestException(
        "Fail to signup with gmail please try again later.",
      );
    }

    const credentials = await createLoginCredentials(newUser);

    return successResponse<ILoginResponse>({
      res,
      statusCode: 201,
      data: { credentials },
    });
  };

  //System service
  signup = async (req: Request, res: Response): Promise<Response> => {
    const { userName, email, password }: ISignupBodyInputsDTO = req.body;

    const checkUserExist = await this.userModel.findOne({
      filter: { email },
      select: "email",
      options: {
        lean: true,
      },
    });

    if (checkUserExist) {
      throw new conflictException("Email exists.");
    }

    const otp = generateNumberOtp();

    const user = await this.userModel.createUser({
      data: [
        {
          userName,
          email,
          password: await generateHash(password),
          confirmEmailOtp: await generateHash(String(otp)),
        },
      ],
      options: {
        validateBeforeSave: true,
      },
    });
    emailEvent.emit("confirmEmail", { to: email, otp });
    return successResponse<ISignupResponse>({
      res,
      statusCode: 201,
      data: { user },
    });
  };

  confirmEmail = async (req: Request, res: Response): Promise<Response> => {
    const { otp, email }: IConfirmEmailBodyInputsDTO = req.body;
    const user = await this.userModel.findOne({
      filter: {
        email,
        confirmEmailOtp: { $exists: true },
        confirmedAt: { $exists: false },
      },
    });

    if (!user) {
      throw new NotFoundException("In-valid accound.");
    }

    if (!(await compareHash(otp, user.confirmEmailOtp as string))) {
      throw new conflictException("In-valid OTP.");
    }
    await this.userModel.updateOne({
      filter: { email },
      update: {
        confirmedAt: new Date(),
        $unset: { confirmEmailOtp: true },
      },
    });

    return res.json({ message: "done" });
  };

  login = async (req: Request, res: Response): Promise<Response> => {
    const { email, password }: ILoginBodyInputsDTO = req.body;
    const user = await this.userModel.findOne({
      filter: { email, provider: providerEnum.system },
    });
    if (!user) {
      throw new NotFoundException("In-valid login data");
    }

    if (!user.confirmedAt) {
      throw new BadRequestException("verify your account first.");
    }

    if (!(await compareHash(password, user.password))) {
      throw new BadRequestException("In-valid login Data.");
    }

    const credentials = await createLoginCredentials(user);
    return successResponse<ILoginResponse>({ res, data: { credentials } });
  };

  sendForgotPasswordCode = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    const { email }: ISendForgotPasswordCodeBodyInputsDTO = req.body;
    const user = await this.userModel.findOne({
      filter: {
        email,
        provider: providerEnum.system,
        confirmedAt: { $exists: true },
      },
    });
    if (!user) {
      throw new NotFoundException(
        "In-valid account dut to the following reasons [Not register, In-valid provider, Not confirmed]",
      );
    }
    const otp = generateNumberOtp();
    const result = await this.userModel.updateOne({
      filter: { email },
      update: {
        resetPasswordOtp: await generateHash(String(otp)),
      },
    });

    if (!result.matchedCount) {
      throw new BadRequestException(
        "Fail to send the rest code please try again later.",
      );
    }

    emailEvent.emit("resetPassword", { to: email, otp });

    const credentials = await createLoginCredentials(user);
    return res.json({
      message: "done",
      data: { credentials },
    });
  };

  verifyForgotPasswordCode = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    const { email, otp }: IVerifyForgotPasswordCodeBodyInputsDTO = req.body;
    const user = await this.userModel.findOne({
      filter: {
        email,
        provider: providerEnum.system,
        resetPasswordOtp: { $exists: true },
      },
    });

    if (!user) {
      throw new NotFoundException(
        "In-valid account dut to the following reasons [Not register, In-valid provider, Not confirmed, missing resetPasswordOtp]",
      );
    }

    if (!(await compareHash(otp, user.resetPasswordOtp as string))) {
      throw new conflictException("In-valid OTP.");
    }

    const result = await this.userModel.updateOne({
      filter: { email },
      update: {
        resetPasswordOtp: await generateHash(String(otp)),
      },
    });

    if (!result.matchedCount) {
      throw new BadRequestException(
        "Fail to send the reset code please try again later.",
      );
    }

    return res.json({
      message: "Done",
    });
  };

  resetForgotPasswordCode = async (
    req: Request,
    res: Response,
  ): Promise<Response> => {
    const { email, otp, password }: IResetForgotPasswordCodeBodyInputsDTO =
      req.body;
    const user = await this.userModel.findOne({
      filter: {
        email,
        provider: providerEnum.system,
        resetPasswordOtp: { $exists: true },
      },
    });

    if (!user) {
      throw new NotFoundException(
        "In-valid account dut to the following reasons [Not register, In-valid provider, Not confirmed, missing resetPasswordOtp]",
      );
    }

    if (!(await compareHash(otp, user.resetPasswordOtp as string))) {
      throw new conflictException("In-valid OTP.");
    }

    const result = await this.userModel.updateOne({
      filter: { email },
      update: {
        password: await generateHash(password),
        changeCredentialsTime: new Date(),
        $unset: { resetPasswordOtp: 1 },
      },
    });

    if (!result.matchedCount) {
      throw new BadRequestException("Fail to rest account password.");
    }

    return res.json({
      message: "Done",
    });
  };
}

export default new AuthenticationService();
