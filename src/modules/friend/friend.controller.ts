import { NextFunction, Request, Response, Router } from "express"
import { friendService as fs } from "./friend.service"
import { IResponse, responseFormatter, validator, authentication } from "../../common"
import * as fv from "./friend.validation"

export const friendRouter = Router({
  strict: true, caseSensitive: true
})

friendRouter.use(authentication())

friendRouter.get("/", validator(fv.listSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await fs.getFriends(req.user!, req.validate.query)
    return { status: 200, data, message: "done" }
  }
))

friendRouter.get("/requests", validator(fv.getRequestsSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await fs.getRequests(req.user!, req.validate.query)
    return { status: 200, data, message: "done" }
  }
))

friendRouter.patch("/requests/:requestId", validator(fv.proceedRequestSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await fs.proceedRequest(req.user!, req.validate.params.requestId, req.validate.body.action)
    return { status: 200, data, message: data.action == "accept" ? "friend request accepted" : "friend request rejected" }
  }
))

friendRouter.delete("/requests/:requestId", validator(fv.requestIdSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await fs.cancelRequest(req.user!, req.validate.params.requestId)
    return { status: 200, data, message: "friend request canceled" }
  }
))

friendRouter.post("/request/:userId", validator(fv.userIdSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await fs.sendRequest(req.user!, req.validate.params.userId)
    return { status: 201, data, message: "friend request sent" }
  }
))

friendRouter.delete("/:userId", validator(fv.userIdSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await fs.unfriend(req.user!, req.validate.params.userId)
    return { status: 200, data, message: "unfriended" }
  }
))
