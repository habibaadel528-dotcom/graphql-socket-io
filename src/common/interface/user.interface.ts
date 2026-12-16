import { Types } from "mongoose"
import { genderEnum, providerEnum, roleEnum } from "../enum"

export interface IUser {
  firstName: string;
  lastName: string;
  userName?:string;
  email: string;
  password: string
  DOB: string;
  gender: genderEnum;
  image: string;
  bio: string;
  deletedAt: string;
  confirmEmail: boolean;
  phone: string;
  provider: providerEnum;
  role: roleEnum;
  changedAt: number;
  isPrivate: boolean;
  followers: Types.ObjectId[];
  following: Types.ObjectId[];
  followRequests: Types.ObjectId[];
  friends: Types.ObjectId[];
  createdAt:string;
  updatedAt:string
}
