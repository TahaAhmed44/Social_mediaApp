import type { NextFunction, Request, Response } from "express";
import type { ZodError, ZodType } from "zod";
import { z } from "zod";
import { BadRequestException } from "../utils/response/error.response";
import { Types } from "mongoose";

type KeyReqType = keyof Request;
type SchemaType = Partial<Record<KeyReqType, ZodType>>;

type validationErrorsType = Array<{
  key: KeyReqType;
  issues: Array<{
    path: (string | number | symbol | undefined)[];
    message: string;
  }>;
}>;

export const validation = (schema: SchemaType) => {
  return (req: Request, res: Response, next: NextFunction): NextFunction => {
    // console.log(schema);
    // console.log(Object.keys(schema));

    const validationErrors: validationErrorsType = [];

    for (const key of Object.keys(schema) as KeyReqType[]) {
      if (!schema[key]) continue;

      if (req.file) {
        req.body.attachment = req.file;
      }
      if (req.files) {
        req.body.attachments = req.files;
      }

      const validationResult = schema[key].safeParse(req[key]);

      if (!validationResult.success) {
        const errors = validationResult.error as ZodError;

        validationErrors.push({
          key,
          issues: errors.issues.map((issue) => {
            return { path: issue.path, message: issue.message };
          }),
        });
      }
    }

    if (validationErrors.length) {
      throw new BadRequestException("Validation error", {
        validationErrors,
      });
    }

    return next() as unknown as NextFunction;
  };
};

export const generalFields = {
  userName: z.string().min(2).max(20),
  email: z.email({ error: "Email must be like: example@domain.com" }),
  password: z
    .string()
    .regex(/^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[a-zA-Z]).{8,}$/),
  confirmPassword: z.string(),
  otp: z.string().regex(/^\d{6}$/),

  file: function (mimetype: string[]) {
    return z
      .strictObject({
        fieldname: z.string(),
        originalname: z.string(),
        encoding: z.string(),
        mimetype: z.string(),
        buffer: z.any().optional(),
        path: z.string().optional(),
        size: z.number(),
      })
      .refine(
        (data) => {
          return data.buffer || data.path;
        },
        {
          error: "neither path or buffer is available",
          path: ["file"],
        },
      );
  },
  id: z.string().refine(
    (data) => {
      return Types.ObjectId.isValid(data);
    },
    {
      error: "In-valid ObjectId format",
    },
  ),
};
