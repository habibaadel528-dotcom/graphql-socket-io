import { notificationModel } from "../../database/index.js"
import { INotification } from "../interface/notification.interface.js"
import { BaseRepository } from "./base.repository"

export class NotificationRepository extends BaseRepository<INotification>{
  constructor(){
    super(notificationModel)
  }
}

export const notificationRepo = new NotificationRepository()
