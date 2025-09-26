import { HUserDocument } from "../../DB/models/user.model";

export interface ILoginResponse {
  credentials: {
    access_token: string;
    refresh_token: string;
  };
}

export interface ISignupResponse {
  user: Partial<HUserDocument>;
}
