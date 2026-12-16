import { Types } from "mongoose"
import { availabilityEnum } from "../enum"
import { IReact } from "./react.interface"

export interface IPost {
  content?: string;
  attachments: string[];
  availability: availabilityEnum;
  reacts: IReact[];
  createdBy: Types.ObjectId;
  createdAt: string;
  updatedAt: string
}
