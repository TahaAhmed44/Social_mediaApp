import * as authValidation from "./auth.validation"
import {z} from "zod"


// export interface ISignupBodyInputsDTO {
//   userName: string;
//   email: string;
//   password: string;
// }


export type ISignupBodyInputsDTO = z.infer<typeof authValidation.signup.body>;

export type IConfirmEmailBodyInputsDTO = z.infer<typeof authValidation.confirmEmail.body>;

export type ILoginBodyInputsDTO = z.infer<typeof authValidation.login.body>;

export type ISendForgotPasswordCodeBodyInputsDTO = z.infer<
  typeof authValidation.sendForgotPasswordCode.body
>;


export type IVerifyForgotPasswordCodeBodyInputsDTO = z.infer<
  typeof authValidation.verifyForgotPasswordCode.body
  >;

  export type IResetForgotPasswordCodeBodyInputsDTO = z.infer<
    typeof authValidation.resetForgotPasswordCode.body
  >;



export type IGmail = z.infer<typeof authValidation.signupWithGmail.body>;


