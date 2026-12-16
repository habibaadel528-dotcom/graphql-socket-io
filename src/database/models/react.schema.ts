import mongoose from "mongoose";
import { reactEnum } from "../../common/enum"
import type { IReact } from "../../common/interface"

export const reactSchema = new mongoose.Schema<IReact>({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: "user", required: true },
  type: { type: Number, enum: reactEnum, default: reactEnum.like }
}, { _id: false })
