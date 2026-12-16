import { Types } from "mongoose"

export interface IMessage {
  senderId: Types.ObjectId;
  receiverId: Types.ObjectId;
  content: string;
  seenAt?: Date | null;
  createdAt: string;
  updatedAt: string
}
