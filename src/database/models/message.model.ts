import mongoose from "mongoose";
import type { IMessage } from "../../common/interface"

let messageSchema = new mongoose.Schema<IMessage>({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
  receiverId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
  content: { type: String, required: true, trim: true, minLength: 1, maxLength: 2000 },
  seenAt: { type: Date, default: null }
}, {
  timestamps: true,
  strictQuery: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
})

messageSchema.index({ senderId: 1, receiverId: 1, createdAt: -1 })
messageSchema.index({ receiverId: 1, seenAt: 1 })

export default mongoose.model<IMessage>("message", messageSchema)
