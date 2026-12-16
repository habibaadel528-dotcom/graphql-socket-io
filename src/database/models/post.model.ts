import mongoose from "mongoose";
import type { IPost } from "../../common/interface"
import { availabilityEnum } from "../../common/enum"
import { reactSchema } from "./react.schema"

let postSchema = new mongoose.Schema<IPost>({
  content: {
    type: String,
    minLength: 1,
    maxLength: 2000,
    trim: true,

    required: function (): boolean {
      return !this.attachments?.length
    }
  },
  attachments: [String],
  availability: {
    type: Number,
    enum: availabilityEnum,
    default: availabilityEnum.public
  },
  reacts: [reactSchema],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "user",
    required: true
  }
}, {
  timestamps: true,
  strictQuery: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true },
})

postSchema.virtual("comments", {
  ref: "comment",
  localField: "_id",
  foreignField: "postId"
})

postSchema.index({ createdBy: 1, createdAt: -1 })

export default mongoose.model<IPost>("post", postSchema)
