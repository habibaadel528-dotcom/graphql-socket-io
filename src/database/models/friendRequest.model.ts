import mongoose from "mongoose";
import type { IFriendRequest } from "../../common/interface"

let friendRequestSchema = new mongoose.Schema<IFriendRequest>({
  senderId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
  receiverId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true }
}, {
  timestamps: true,
  strictQuery: true
})

friendRequestSchema.index({ senderId: 1, receiverId: 1 }, { unique: true })
friendRequestSchema.index({ receiverId: 1, createdAt: -1 })

export default mongoose.model<IFriendRequest>("friendRequest", friendRequestSchema)
