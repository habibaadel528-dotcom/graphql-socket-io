import { userModel } from "../../database/index.js"
import { IUser } from "../interface/user.interface.js"
import  {BaseRepository} from "./base.repository"

export class UserRepository extends BaseRepository<IUser>{
  constructor(){
    super(userModel)
  }
}

export const userRepo = new UserRepository()
