import { HydratedDocument, Types } from "mongoose"
import { IComment, IUser } from "../../common/interface"
import { commentRepo, CommentRepository } from "../../common/repository"
import { BadRequestException, ForbiddenException, NotFoundException } from "../../common/exceptions/application.exception"
import { notificationTypeEnum, reactEnum } from "../../common/enum"
import { applyReact, summarizeReacts } from "../../common/utils"
import { withImageUrl } from "../../common/utils/assets.helper"
import { AUTHOR_FIELDS, postService } from "../post/post.service"
import { notificationService } from "../notification/notification.service"
import { createCommentDTO, updateCommentDTO } from "./dto/comment.dto"

const PREVIEW_REPLIES = 3

class CommentService {
  private readonly commentRepo: CommentRepository

  constructor() {
    this.commentRepo = commentRepo
  }

  private async getCommentOrThrow(commentId: string | Types.ObjectId): Promise<HydratedDocument<IComment>> {
    let comment = await this.commentRepo.findById({ id: commentId }) as HydratedDocument<IComment> | null
    if (!comment) throw new NotFoundException("comment not found")
    return comment
  }

  private async present(comment: any, viewer: HydratedDocument<IUser>) {
    let data: any = typeof comment.toJSON == "function" ? comment.toJSON() : { ...comment }
    data.reacts = summarizeReacts(comment.reacts || [], viewer._id)
    if (data.createdBy && typeof data.createdBy == "object" && data.createdBy.firstName) {
      data.createdBy = await withImageUrl(data.createdBy)
    }
    delete data.id
    return data
  }

  async collectThreadIds(rootIds: Types.ObjectId[]): Promise<Types.ObjectId[]> {
    let all: Types.ObjectId[] = [...rootIds]
    let level = rootIds
    while (level.length) {
      let children = await this.commentRepo.find({ filter: { parentId: { $in: level } }, projection: { _id: 1 } })
      level = children.map((c) => c._id as Types.ObjectId)
      all.push(...level)
    }
    return all
  }

  async deleteCommentsCascade(ids: Types.ObjectId[]) {
    if (!ids.length) return 0
    let result = await this.commentRepo.deleteMany({ filter: { _id: { $in: ids } } })
    await notificationService.deleteByComments(ids)
    return result.deletedCount
  }

  async createComment(user: HydratedDocument<IUser>, postId: string, data: createCommentDTO) {
    let post = await postService.getPostOrThrow(postId)
    await postService.checkCanView(user, post)

    let parent: HydratedDocument<IComment> | null = null
    if (data.parentId) {
      parent = await this.getCommentOrThrow(data.parentId)
      if (parent.postId.toString() != post._id.toString()) {
        throw new BadRequestException("this comment doesn't belong to this post")
      }
    }

    let comment = await this.commentRepo.create({
      data: {
        content: data.content,
        postId: post._id,
        parentId: parent ? parent._id : null,
        createdBy: user._id
      }
    })

    await notificationService.notify({
      recipientId: parent ? parent.createdBy : post.createdBy,
      senderId: user._id,
      type: parent ? notificationTypeEnum.reply : notificationTypeEnum.comment,
      postId: post._id,
      commentId: comment._id,
      senderName: `${user.firstName} ${user.lastName}`
    })

    return comment
  }

  async getPostComments(user: HydratedDocument<IUser>, postId: string, { page, limit }: { page?: number, limit?: number }) {
    let post = await postService.getPostOrThrow(postId)
    await postService.checkCanView(user, post)

    let result = await this.commentRepo.pagination({
      filter: { postId: post._id, parentId: null },
      options: {
        sort: { createdAt: -1 },
        populate: [{ path: "createdBy", select: AUTHOR_FIELDS }]
      },
      ...(page ? { page } : {}),
      ...(limit ? { limit } : {})
    })

    let mainIds = result.data.map((c: any) => c._id)
    let replies = mainIds.length
      ? await this.commentRepo.find({
        filter: { parentId: { $in: mainIds } },
        options: { sort: { createdAt: 1 }, populate: [{ path: "createdBy", select: AUTHOR_FIELDS }] }
      })
      : []

    let data = await Promise.all(result.data.map(async (comment: any) => {
      let own = replies.filter((r) => r.parentId?.toString() == comment._id.toString())
      return {
        ...(await this.present(comment, user)),
        repliesCount: own.length,
        replies: await Promise.all(own.slice(0, PREVIEW_REPLIES).map((r) => this.present(r, user)))
      }
    }))

    return { data, meta: result.meta }
  }

  async getReplies(user: HydratedDocument<IUser>, commentId: string, { page, limit }: { page?: number, limit?: number }) {
    let comment = await this.getCommentOrThrow(commentId)
    let post = await postService.getPostOrThrow(comment.postId)
    await postService.checkCanView(user, post)

    let result = await this.commentRepo.pagination({
      filter: { parentId: comment._id },
      options: {
        sort: { createdAt: 1 },
        populate: [{ path: "createdBy", select: AUTHOR_FIELDS }]
      },
      ...(page ? { page } : {}),
      ...(limit ? { limit } : {})
    })

    let ids = result.data.map((c: any) => c._id)
    let childCounts = ids.length ? await this.commentRepo.find({ filter: { parentId: { $in: ids } }, projection: { parentId: 1 } }) : []
    let data = await Promise.all(result.data.map(async (r: any) => ({
      ...(await this.present(r, user)),
      repliesCount: childCounts.filter((c) => c.parentId?.toString() == r._id.toString()).length
    })))

    return { data, meta: result.meta }
  }

  async getComment(user: HydratedDocument<IUser>, commentId: string) {
    let comment = await this.getCommentOrThrow(commentId)
    let post = await postService.getPostOrThrow(comment.postId)
    await postService.checkCanView(user, post)

    let data: any = await this.present(await this.commentRepo.findById({
      id: commentId,
      options: { populate: [{ path: "createdBy", select: AUTHOR_FIELDS }] }
    }), user)

    data.repliesCount = await this.commentRepo.countDocument({ filter: { parentId: comment._id } })
    return data
  }

  async reactComment(user: HydratedDocument<IUser>, commentId: string, type: reactEnum = reactEnum.like) {
    let comment = await this.getCommentOrThrow(commentId)
    let post = await postService.getPostOrThrow(comment.postId)
    await postService.checkCanView(user, post)

    let result = applyReact(comment.reacts, user._id, type)
    comment.markModified("reacts")
    await comment.save()

    return {
      action: result.action,
      myReact: result.type === null ? null : reactEnum[result.type],
      reacts: summarizeReacts(comment.reacts, user._id)
    }
  }

  async updateComment(user: HydratedDocument<IUser>, commentId: string, data: updateCommentDTO) {
    let comment = await this.getCommentOrThrow(commentId)
    if (comment.createdBy.toString() != user._id.toString()) {
      throw new ForbiddenException("only the comment owner can update this comment")
    }

    return await this.commentRepo.findByIdAndUpdate({
      id: comment._id,
      update: { $set: { content: data.content } }
    })
  }

  async deleteComment(user: HydratedDocument<IUser>, commentId: string) {
    let comment = await this.getCommentOrThrow(commentId)
    let isCommentOwner = comment.createdBy.toString() == user._id.toString()

    if (!isCommentOwner) {
      let post = await postService.getPostOrThrow(comment.postId)
      let isPostOwner = post.createdBy.toString() == user._id.toString()
      if (!isPostOwner) {
        throw new ForbiddenException("only the comment owner or the post owner can delete this comment")
      }
    }

    let ids = await this.collectThreadIds([comment._id])
    let deletedCount = await this.deleteCommentsCascade(ids)
    return { deletedCount }
  }
}

export const commentService = new CommentService()
