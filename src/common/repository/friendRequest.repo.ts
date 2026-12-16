import { friendRequestModel } from "../../database/index.js"
import { IFriendRequest } from "../interface/friendRequest.interface.js"
import { BaseRepository } from "./base.repository"

export class FriendRequestRepository extends BaseRepository<IFriendRequest>{
  constructor(){
    super(friendRequestModel)
  }
}

export const friendRequestRepo = new FriendRequestRepository()
