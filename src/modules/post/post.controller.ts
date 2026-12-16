import { NextFunction, Request, Response, Router } from "express"
import { postService as ps } from "./post.service"
import { IResponse, responseFormatter, validator, authentication, cloudUpload } from "../../common"
import { fileValidation } from "../../common/utils"
import * as pv from "./post.validation"
import { commentRouter } from "../comment/comment.controller"
import { reactEnum } from "../../common/enum"

export const postRouter = Router({
  strict: true, caseSensitive: true
})

postRouter.use(authentication())

postRouter.use("/:postId/comment", commentRouter)

const attachments = cloudUpload({
  validation: [...fileValidation.image, ...fileValidation.video, ...fileValidation.document],
  maxSizeMB: 20
}).array("attachments", 10)

postRouter.post("/", attachments, validator(pv.createPostSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ps.createPost(req.user!, req.validate.body, req.files as Express.Multer.File[])
    return { status: 201, data, message: "post created" }
  }
))

postRouter.post("/attachments/presign", validator(pv.presignAttachmentSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ps.createAttachmentUploadUrl(req.user!, req.validate.body)
    return { status: 200, data, message: "upload the file with PUT to this url , then use the key" }
  }
))

postRouter.get("/", validator(pv.getPostsSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ps.getMyPosts(req.user!, req.validate.query)
    return { status: 200, data, message: "done" }
  }
))

postRouter.get("/feed", validator(pv.getPostsSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ps.getFeed(req.user!, req.validate.query)
    return { status: 200, data, message: "done" }
  }
))

postRouter.get("/:postId", validator(pv.postIdSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ps.getPost(req.user!, req.validate.params.postId)
    return { status: 200, data, message: "done" }
  }
))

postRouter.patch("/:postId", attachments, validator(pv.updatePostSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ps.updatePost(req.user!, req.validate.params.postId, req.validate.body, req.files as Express.Multer.File[])
    return { status: 200, data, message: "post updated" }
  }
))

postRouter.delete("/:postId", validator(pv.postIdSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ps.deletePost(req.user!, req.validate.params.postId)
    return { status: 200, data, message: "post deleted" }
  }
))

postRouter.post("/:postId/like", validator(pv.postIdSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ps.reactPost(req.user!, req.validate.params.postId, reactEnum.like)
    return { status: 200, data, message: data.action == "removed" ? "like removed" : "post liked" }
  }
))

postRouter.post("/:postId/react", validator(pv.reactSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ps.reactPost(req.user!, req.validate.params.postId, req.validate.body.type)
    return { status: 200, data, message: `react ${data.action}` }
  }
))

postRouter.get("/:postId/reacts", validator(pv.postIdSchema), responseFormatter(
  async (req: Request, res: Response, next: NextFunction): Promise<IResponse> => {
    let data = await ps.getPostReacts(req.user!, req.validate.params.postId)
    return { status: 200, data, message: "done" }
  }
))
