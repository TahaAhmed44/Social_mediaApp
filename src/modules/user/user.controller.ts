import { Router } from "express";
import {
  authentication,
  authorization,
} from "../../middleware/authentication.middleware";
import { validation } from "../../middleware/validation.middleware";
import userService from "./user.service";
import * as userValidation from "../user/user.validation";
import { TokenEnum } from "../../utils/security/token.security";
import {
  cloudFileUpload,
  fileValidation,
  StorageEnum,
} from "../../utils/multer/cloud.multer";
import { endPoint } from "./user.authorization";

const router = Router();

router.get("/profile", authentication(), userService.profile);

router.delete(
  "{/:userId}/freeze-account",
  authentication(),
  validation(userValidation.freezeAccount),
  userService.freezeAccount,
);

router.delete(
  "/:userId/hard-delete-account",
  authorization(endPoint.hardDeleteAccount),
  validation(userValidation.hardDeleteAccount),
  userService.hardDeleteAccount,
);

router.patch(
  "/:userId/restore-account",
  authorization(endPoint.restoreAccount),
  validation(userValidation.restoreAccount),
  userService.restoreAccount,
);

router.patch(
  "/profile-image",
  authentication(),
  // cloudFileUpload({
  //   validation: fileValidation.image,
  //   maxSizeMB: 5,
  //   storageApproach: StorageEnum.disk,
  // }).single("image"),
  userService.profileImage,
);

router.patch(
  "/profile-cover-image",
  authentication(),
  cloudFileUpload({
    validation: fileValidation.image,
    maxSizeMB: 5,
    storageApproach: StorageEnum.disk,
  }).array("images", 2),
  userService.profileCoverImage,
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
