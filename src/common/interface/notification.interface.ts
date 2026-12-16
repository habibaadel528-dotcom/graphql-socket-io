import { Types } from "mongoose"
import { notificationTypeEnum } from "../enum"

export interface INotification {
  recipientId: Types.ObjectId;
  senderId: Types.ObjectId;
  type: notificationTypeEnum;
  postId: Types.ObjectId;
  commentId: Types.ObjectId;
  message: string;
  isSeen: boolean;
  seenAt?: Date;
  createdAt: string;
  updatedAt: string
}
