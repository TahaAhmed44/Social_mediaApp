import postService from "./post.service";
import { validation } from "../../middleware/validation.middleware";
import * as postValidation from "./post.validation";
import { authentication } from "../../middleware/authentication.middleware";
import {
  cloudFileUpload,
  fileValidation,
} from "../../utils/multer/cloud.multer";
import { Router } from "express";

const router = Router();

router.post(
  "/",
  authentication(),
  cloudFileUpload({ validation: fileValidation.image }).array("attachments", 2),
  validation(postValidation.createPost),
  postService.createPost,
);

router.patch(
  "/:postId/like",
  authentication(),
  validation(postValidation.likePost),
  postService.likePost,
);

export default router;
