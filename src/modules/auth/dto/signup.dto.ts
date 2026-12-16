import {z} from "zod";
import { signupSchema, loginSchema, resetPasswordSchema, confirmEmailSchema } from "../auth.validation";

export type signUpDTO = z.infer<ReturnType<typeof signupSchema>>["body"]
export type loginDTO = z.infer<ReturnType<typeof loginSchema>>["body"]
export type confirmEmailDTO = z.infer<ReturnType<typeof confirmEmailSchema>>["body"]
export type resetPasswordDTO = z.infer<ReturnType<typeof resetPasswordSchema>>["body"]
