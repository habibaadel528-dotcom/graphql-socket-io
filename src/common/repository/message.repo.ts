import { messageModel } from "../../database/index.js"
import { IMessage } from "../interface/message.interface.js"
import { BaseRepository } from "./base.repository"

export class MessageRepository extends BaseRepository<IMessage>{
  constructor(){
    super(messageModel)
  }
}

export const messageRepo = new MessageRepository()
