import { Types } from "mongoose"
import { IReact } from "./react.interface"

export interface IComment {
  content: string;
  postId: Types.ObjectId;
  parentId: Types.ObjectId | null;
  reacts: IReact[];
  createdBy: Types.ObjectId;
  createdAt: string;
  updatedAt: string
}
