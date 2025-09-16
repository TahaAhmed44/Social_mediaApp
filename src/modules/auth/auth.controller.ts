import authService from "./auth.service";
import * as authValidation from "./auth.validation";
import { validation } from "../../middleware/validation.middleware";
import { Router } from "express";
const router = Router();

router.post("/signup", validation(authValidation.signup), authService.signup);

router.post(
  "/signup-gmail",
  validation(authValidation.signupWithGmail),
  authService.signupWithGmail,
);

router.post(
  "/login-gmail",
  validation(authValidation.signupWithGmail),
  authService.loginWithGmail,
);

router.patch(
  "/confirm-email",
  validation(authValidation.confirmEmail),
  authService.confirmEmail,
);

router.patch(
  "/send-forgot-password",
  validation(authValidation.sendForgotPasswordCode),
  authService.sendForgotPasswordCode,
);

router.patch(
  "/verify-forgot-password",
  validation(authValidation.verifyForgotPasswordCode),
  authService.verifyForgotPasswordCode,
);

router.patch(
  "/reset-forgot-password",
  validation(authValidation.resetForgotPasswordCode),
  authService.resetForgotPasswordCode,
);


router.post("/login", authService.login);

export default router;
