import type { HydratedDocument } from "mongoose"
import type { JwtPayload } from "jsonwebtoken"
import type { IUser } from "./user.interface"

declare module "express-serve-static-core"{
  interface Request{
    validate:any
    user? : HydratedDocument<IUser>
    decoded? : JwtPayload
  }
}
