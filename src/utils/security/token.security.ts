import { v4 as uuid } from "uuid";
import type { JwtPayload, Secret, SignOptions } from "jsonwebtoken";
import { sign, verify } from "jsonwebtoken";
import { HUserDocument, RoleEnum, UserModel } from "../../DB/models/user.model";
import {
  BadRequestException,
  UnauthorizedException,
} from "../response/error.response";
import { UserRepository } from "../../DB/repository/user.repository";
import { TokenRepository } from "../../DB/repository/token.repository";
import { HTokenDocument, TokenModel } from "../../DB/models/token.model";

export enum SignatureLevelEnum {
  Bearer = "Bearer",
  System = "System",
}

export enum TokenEnum {
  access = "access",
  refresh = "refresh",
}

export enum LogoutEnum {
  only = "only",
  all = "all",
}

export const generateToken = async ({
  payload,
  secretKey = process.env.ACCESS_USER_TOKEN_SIGNATURE as string,
  options = { expiresIn: Number(process.env.ACCESS_TOKEN_EXPIRES_IN) },
}: {
  payload: object;
  secretKey?: Secret;
  options?: SignOptions;
}): Promise<string> => {
  return sign(payload, secretKey, options);
};

export const verifyToken = async ({
  token,
  secretKey = process.env.ACCESS_USER_TOKEN_SIGNATURE as string,
}: {
  token: string;
  secretKey?: Secret;
}): Promise<JwtPayload> => {
  return verify(token, secretKey) as JwtPayload;
};

export const detectSignatureLevel = async (
  role: RoleEnum = RoleEnum.user,
): Promise<SignatureLevelEnum> => {
  let signatureLevel: SignatureLevelEnum = SignatureLevelEnum.Bearer;
  switch (role) {
    case RoleEnum.admin:
      signatureLevel = SignatureLevelEnum.System;
      break;
    default:
      signatureLevel = SignatureLevelEnum.Bearer;
      break;
  }
  return signatureLevel;
};

export const getSignatures = async (
  signatureLevel: SignatureLevelEnum = SignatureLevelEnum.Bearer,
): Promise<{ access_Signature: string; refresh_Signature: string }> => {
  let signatures: { access_Signature: string; refresh_Signature: string } = {
    access_Signature: "",
    refresh_Signature: "",
  };
  switch (signatureLevel) {
    case SignatureLevelEnum.System:
      signatures.access_Signature = process.env
        .ACCESS_SYSTEM_TOKEN_SIGNATURE as string;
      signatures.refresh_Signature = process.env
        .REFRESH_SYSTEM_TOKEN_SIGNATURE as string;
      break;
    default:
      signatures.access_Signature = process.env
        .ACCESS_USER_TOKEN_SIGNATURE as string;
      signatures.refresh_Signature = process.env
        .REFRESH_USER_TOKEN_SIGNATURE as string;
      break;
  }
  return signatures;
};

export const createLoginCredentials = async (user: HUserDocument) => {
  const signatureLevel = await detectSignatureLevel(user.role);
  const signatures = await getSignatures(signatureLevel);
  console.log({ signatures });
  const jwtid = uuid();
  const access_token = await generateToken({
    payload: {
      _id: user._id,
      name: user.userName,
    },
    secretKey: signatures.access_Signature,
    options: { expiresIn: Number(process.env.ACCESS_TOKEN_EXPIRES_IN), jwtid },
  });

  const refresh_token = await generateToken({
    payload: {
      _id: user._id,
      name: user.userName,
    },
    secretKey: signatures.refresh_Signature,
    options: { expiresIn: Number(process.env.REFRESH_TOKEN_EXPIRES_IN), jwtid },
  });

  return { access_token, refresh_token };
};

export const decodedToken = async ({
  authorization,
  tokenType = TokenEnum.access,
}: {
  authorization: string;
  tokenType?: TokenEnum;
}) => {
  const userModel = new UserRepository(UserModel);
  const tokenModel = new TokenRepository(TokenModel);
  const [bearerKey, token] = authorization.split(" ");
  if (!bearerKey || !token) {
    throw new UnauthorizedException("Missing token parts.");
  }

  const signatures = await getSignatures(bearerKey as SignatureLevelEnum);
  const decoded = await verifyToken({
    token,
    secretKey:
      tokenType === TokenEnum.refresh
        ? signatures.refresh_Signature
        : signatures.access_Signature,
  });

  if (!decoded?._id || !decoded?.iat) {
    throw new BadRequestException("In-valid token payload.");
  }

  if (await tokenModel.findOne({ filter: { jti: decoded.jti } })) {
    throw new UnauthorizedException("In-valid or login credentials.");
  }

  const user = await userModel.findOne({ filter: { _id: decoded._id } });
  if (!user) {
    throw new BadRequestException("Not register account.");
  }
  if ((user.changeCredentialsTime?.getTime() || 0) > decoded.iat * 1000) {
    throw new UnauthorizedException("In-valid or login credentials.");
  }

  return { user, decoded };
};

export const createRevokeToken = async (
  decoded: JwtPayload,
): Promise<HTokenDocument> => {
  const tokenModel = new TokenRepository(TokenModel);
  const [result] =
    (await tokenModel.create({
      data: [
        {
          jti: decoded?.jti as string,
          expiresIn:
            (decoded?.iat as number) +
            Number(process.env.REFRESH_TOKEN_EXPIRES_IN),
          userId: decoded?._id,
        },
      ],
    })) || [];
  if (!result) {
    throw new BadRequestException("Fail to revoke this token.");
  }
  return result;
};
