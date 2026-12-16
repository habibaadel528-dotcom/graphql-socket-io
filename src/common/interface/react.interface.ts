import { Types } from "mongoose"
import { reactEnum } from "../enum"

export interface IReact {
  userId: Types.ObjectId;
  type: reactEnum
}
