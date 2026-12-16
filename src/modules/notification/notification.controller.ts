import { NextFunction, Request, Response, Router } from "express"
import { notificationService as ns } from "./notification.service"
import { IResponse, responseFormatter, validator, authentication } from "../../common"
import * as nv from "./notification.validation"

export const notificationRouter = Router({
  strict: true, caseSensitive: true
})

notificationRouter.use(authentication())

notificationRouter.get("/", validator(nv.getNotificationsSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ns.getMyNotifications(req.user!, req.validate.query)
    return { status: 200, data, message: "done" }
  }
))

notificationRouter.get("/unseen-count", responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ns.getUnseenCount(req.user!)
    return { status: 200, data, message: "done" }
  }
))

notificationRouter.patch("/seen-all", responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ns.markAllAsSeen(req.user!)
    return { status: 200, data, message: "all notifications marked as seen" }
  }
))

notificationRouter.patch("/:notificationId/seen", validator(nv.notificationIdSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ns.markAsSeen(req.user!, req.validate.params.notificationId)
    return { status: 200, data, message: "notification marked as seen" }
  }
))

notificationRouter.delete("/", responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ns.deleteAllNotifications(req.user!)
    return { status: 200, data, message: "all notifications deleted" }
  }
))

notificationRouter.delete("/:notificationId", validator(nv.notificationIdSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ns.deleteNotification(req.user!, req.validate.params.notificationId)
    return { status: 200, data, message: "notification deleted" }
  }
))
