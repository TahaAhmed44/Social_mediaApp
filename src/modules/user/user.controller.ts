import { Router } from "express";
import { authentication } from "../../middleware/authentication.middleware";
import { validation } from "../../middleware/validation.middleware";
import userService from "./user.service";
import * as userValidation from "../user/user.validation";
import { TokenEnum } from "../../utils/security/token.security";
import { cloudFileUpload, StorageEnum } from "../../utils/multer/cloud.multer";

const router = Router();

router.get("/profile", authentication(), userService.profile);

router.patch(
  "/profile-image",
  authentication(),
  cloudFileUpload({ storageApproach: StorageEnum.memory }).single("image"),
  userService.profileImage,
);

router.post(
  "/refresh-token",
  authentication(TokenEnum.refresh),
  userService.refreshToken,
);

router.post(
  "/logout",
  authentication(),
  validation(userValidation.logout),
  userService.logout,
);

export default router;
