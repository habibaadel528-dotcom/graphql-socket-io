import mongoose from "mongoose";
import type { INotification } from "../../common/interface"
import { notificationTypeEnum } from "../../common/enum"

let notificationSchema = new mongoose.Schema<INotification>({
  recipientId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
    required: true
  },
  senderId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
    required: true
  },
  type: {
    type: Number,
    enum: notificationTypeEnum,
    required: true
  },
  postId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "post",
    required: true
  },
  commentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "comment",
    required: true
  },
  message: {
    type: String,
    required: true
  },
  isSeen: {
    type: Boolean,
    default: false
  },
  seenAt: Date
}, {
  timestamps: true,
  strictQuery: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
})

notificationSchema.index({ recipientId: 1, isSeen: 1, createdAt: -1 })
notificationSchema.index({ commentId: 1 })

export default mongoose.model<INotification>("notification", notificationSchema)
