import mongoose from "mongoose";
import * as enums from "../../common/enum";
import type { IUser } from "../../common/interface"

let userSchema = new mongoose.Schema<IUser>({
  firstName: {
    type: String,
    required: true,
    minLength: 2,
    maxLength: 30,
    trim: true
  },
  lastName: {
    type: String,
    required: true,
    minLength: 2,
    maxLength: 30,
    trim: true
  },
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  password: {
    type: String,
    required: function ():boolean {
      return this.provider == enums.providerEnum.system
    },
    minLength: 6
  },
  DOB: Date,
  gender: {
    type: Number,
    enum: enums.genderEnum,
    default: enums.genderEnum.male
  },
  image: String,
  bio: {
    type: String,
    maxLength: 200,
    trim: true
  },
  deletedAt: Date,
  confirmEmail: Boolean,
  phone: String,
  provider: {
    type: Number,
    enum: enums.providerEnum,
    default: enums.providerEnum.system
  },
  role: {
    type: Number,
    enum: enums.roleEnum,
    default: enums.roleEnum.user
  },
  changedAt: Number,

  isPrivate: {
    type: Boolean,
    default: false
  },
  followers: [{ type: mongoose.Schema.Types.ObjectId, ref: "user" }],
  following: [{ type: mongoose.Schema.Types.ObjectId, ref: "user" }],
  followRequests: [{ type: mongoose.Schema.Types.ObjectId, ref: "user" }],
  friends: [{ type: mongoose.Schema.Types.ObjectId, ref: "user" }]
}, {
  timestamps: true,
  strictQuery: true,
  toJSON: {
    virtuals: true,

    transform: (_doc, ret: any) => {
      delete ret.password
      delete ret.changedAt
      delete ret.__v
      return ret
    }
  },
  toObject: { virtuals: true },
})

userSchema.virtual("fullName").set(function (value:string) {
  let [firstName, lastName] = value.split(" ") as [string, string]
  this.firstName = firstName
  this.lastName = lastName
}).get(function () {
  return `${this.firstName} ${this.lastName}`
})

userSchema.index({ firstName: "text", lastName: "text" })

export default mongoose.model<IUser>("user", userSchema)
