import { Types } from "mongoose"

export interface IFriendRequest {
  senderId: Types.ObjectId;
  receiverId: Types.ObjectId;
  createdAt: string;
  updatedAt: string
}
