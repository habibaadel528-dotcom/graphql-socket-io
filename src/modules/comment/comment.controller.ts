import { NextFunction, Request, Response, Router } from "express"
import { commentService as cs } from "./comment.service"
import { IResponse, responseFormatter, validator, authentication } from "../../common"
import * as cv from "./comment.validation"

export const commentRouter = Router({
  strict: true, caseSensitive: true, mergeParams: true
})

commentRouter.post("/", validator(cv.createCommentSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await cs.createComment(req.user!, req.validate.params.postId, req.validate.body)
    return { status: 201, data, message: data.parentId ? "reply created" : "comment created" }
  }
))

commentRouter.get("/", validator(cv.getPostCommentsSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await cs.getPostComments(req.user!, req.validate.params.postId, req.validate.query)
    return { status: 200, data, message: "done" }
  }
))

export const singleCommentRouter = Router({
  strict: true, caseSensitive: true
})

singleCommentRouter.use(authentication())

singleCommentRouter.get("/:commentId", validator(cv.commentIdSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await cs.getComment(req.user!, req.validate.params.commentId)
    return { status: 200, data, message: "done" }
  }
))

singleCommentRouter.get("/:commentId/replies", validator(cv.getRepliesSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await cs.getReplies(req.user!, req.validate.params.commentId, req.validate.query)
    return { status: 200, data, message: "done" }
  }
))

singleCommentRouter.post("/:commentId/react", validator(cv.reactCommentSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await cs.reactComment(req.user!, req.validate.params.commentId, req.validate.body.type)
    return { status: 200, data, message: `react ${data.action}` }
  }
))

singleCommentRouter.patch("/:commentId", validator(cv.updateCommentSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await cs.updateComment(req.user!, req.validate.params.commentId, req.validate.body)
    return { status: 200, data, message: "comment updated" }
  }
))

singleCommentRouter.delete("/:commentId", validator(cv.commentIdSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await cs.deleteComment(req.user!, req.validate.params.commentId)
    return { status: 200, data, message: "comment and its replies deleted" }
  }
))
