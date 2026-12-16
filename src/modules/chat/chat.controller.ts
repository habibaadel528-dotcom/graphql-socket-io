import { NextFunction, Request, Response, Router } from "express"
import { chatService as chs } from "./chat.service"
import { IResponse, responseFormatter, validator, authentication } from "../../common"
import * as chv from "./chat.validation"

export const chatRouter = Router({ strict: true, caseSensitive: true })

chatRouter.use(authentication())

chatRouter.get("/", validator(() => chv.conversationsSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await chs.getConversations(req.user!, req.validate.query)
    return { status: 200, data, message: "done" }
  }
))

chatRouter.get("/:userId", validator(() => chv.historySchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await chs.getHistory(req.user!, req.validate.params.userId, req.validate.query)
    return { status: 200, data, message: "done" }
  }
))

chatRouter.post("/:userId", validator(() => chv.sendMessageRestSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await chs.sendMessage(req.user!, req.validate.params.userId, req.validate.body.content)
    return { status: 201, data, message: "message sent" }
  }
))

chatRouter.patch("/:userId/seen", validator(() => chv.seenRestSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await chs.markSeen(req.user!, req.validate.params.userId)
    return { status: 200, data, message: "messages marked as seen" }
  }
))
