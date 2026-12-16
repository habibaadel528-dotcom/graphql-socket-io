import { HydratedDocument, Types } from "mongoose"
import { IPost, IUser } from "../../common/interface"
import { commentRepo, CommentRepository, postRepo, PostRepository, userRepo, UserRepository } from "../../common/repository"
import { BadRequestException, ForbiddenException, NotFoundException } from "../../common/exceptions/application.exception"
import { availabilityEnum, reactEnum } from "../../common/enum"
import { emitToUser, s3Service } from "../../common/services"
import { applyReact, summarizeReacts } from "../../common/utils"
import { withImageUrl } from "../../common/utils/assets.helper"
import { createPostDTO, updatePostDTO } from "./dto/post.dto"
import { notificationService } from "../notification/notification.service"

export const AUTHOR_FIELDS = "firstName lastName image"
const MAX_ATTACHMENTS = 10

class PostService {
  private readonly postRepo: PostRepository
  private readonly commentRepo: CommentRepository
  private readonly userRepo: UserRepository

  constructor() {
    this.postRepo = postRepo
    this.commentRepo = commentRepo
    this.userRepo = userRepo
  }

  private postsPath = (userId: Types.ObjectId | string) => `users/${userId.toString()}/posts`

  async getPostOrThrow(postId: string | Types.ObjectId): Promise<HydratedDocument<IPost>> {
    let post = await this.postRepo.findById({ id: postId }) as HydratedDocument<IPost> | null
    if (!post) throw new NotFoundException("post not found")
    return post
  }

  async checkCanView(viewer: HydratedDocument<IUser>, post: HydratedDocument<IPost> | IPost & { _id: any }) {
    let authorId = (post.createdBy as any)?._id ?? post.createdBy
    if (authorId.toString() == viewer._id.toString()) return

    if (post.availability == availabilityEnum.onlyMe) throw new ForbiddenException("this post is private")

    let author = await this.userRepo.findById({ id: authorId }) as HydratedDocument<IUser> | null
    if (!author || author.deletedAt) throw new NotFoundException("post not found")

    let isFriend = (author.friends || []).some((id) => id.toString() == viewer._id.toString())
    let follows = viewer.following.some((id) => id.toString() == author!._id.toString())

    if (post.availability == availabilityEnum.friends && !isFriend) {
      throw new ForbiddenException("only friends can see this post")
    }
    if (author.isPrivate && !follows && !isFriend) {
      throw new ForbiddenException("this post belongs to a private account")
    }
  }

  checkOwner(user: HydratedDocument<IUser>, post: HydratedDocument<IPost>, action: string) {
    if (post.createdBy.toString() != user._id.toString()) {
      throw new ForbiddenException(`only the post owner can ${action} this post`)
    }
  }

  private async checkPresignedKeys(user: HydratedDocument<IUser>, keys: string[] = []) {
    for (let key of keys) {
      if (!s3Service.isOwnKey(key, user.id) || !key.includes("/posts/")) throw new BadRequestException(`invalid attachment key: ${key}`)
      if (!await s3Service.exists(key)) throw new BadRequestException(`attachment not uploaded yet: ${key}`)
    }
    return keys
  }

  async serialize(post: any, viewer?: HydratedDocument<IUser>) {
    let data: any = typeof post.toJSON == "function" ? post.toJSON() : { ...post }
    data.attachments = await Promise.all((data.attachments || []).map((key: string) => s3Service.toUrl(key)))
    data.reacts = summarizeReacts(post.reacts || [], viewer?._id)
    data.availability = availabilityEnum[data.availability] ?? data.availability
    if (data.createdBy && typeof data.createdBy == "object" && data.createdBy.firstName) {
      data.createdBy = await withImageUrl(data.createdBy)
    }
    delete data.id
    return data
  }

  async createPost(user: HydratedDocument<IUser>, data: createPostDTO, files: Express.Multer.File[] = []) {
    let presigned = await this.checkPresignedKeys(user, data.attachmentKeys)
    if (!data.content && !files.length && !presigned.length) {
      throw new BadRequestException("a post needs content or at least one attachment")
    }
    if (files.length + presigned.length > MAX_ATTACHMENTS) throw new BadRequestException(`max ${MAX_ATTACHMENTS} attachments`)

    let uploaded = files.length ? await s3Service.uploadFiles({ files, path: this.postsPath(user._id) }) : []

    try {
      let post = await this.postRepo.create({
        data: {
          ...(data.content ? { content: data.content } : {}),
          availability: data.availability ?? availabilityEnum.public,
          attachments: [...uploaded, ...presigned],
          createdBy: user._id
        }
      })
      return await this.serialize(post, user)
    } catch (error) {
      await s3Service.deleteFiles(uploaded).catch(() => { })
      throw error
    }
  }

  async createAttachmentUploadUrl(user: HydratedDocument<IUser>, { originalname, contentType }: { originalname: string, contentType: string }) {
    return await s3Service.createUploadPresignedUrl({ path: this.postsPath(user._id), originalname, contentType })
  }

  async getMyPosts(user: HydratedDocument<IUser>, { page, limit }: { page?: number, limit?: number }) {
    let result = await this.postRepo.pagination({
      filter: { createdBy: user._id },
      options: {
        sort: { createdAt: -1 },
        populate: [{ path: "createdBy", select: AUTHOR_FIELDS }]
      },
      ...(page ? { page } : {}),
      ...(limit ? { limit } : {})
    })
    return { data: await Promise.all(result.data.map((p) => this.serialize(p, user))), meta: result.meta }
  }

  async getFeed(user: HydratedDocument<IUser>, { page, limit }: { page?: number, limit?: number }) {
    let friends = user.friends || []
    let followingOnly = user.following.filter((id) => !friends.some((f) => f.toString() == id.toString()))

    let result = await this.postRepo.pagination({
      filter: {
        $or: [
          { createdBy: user._id },
          { createdBy: { $in: friends }, availability: { $in: [availabilityEnum.public, availabilityEnum.friends] } },
          { createdBy: { $in: followingOnly }, availability: availabilityEnum.public }
        ]
      },
      options: {
        sort: { createdAt: -1 },
        populate: [{ path: "createdBy", select: AUTHOR_FIELDS }]
      },
      ...(page ? { page } : {}),
      ...(limit ? { limit } : {})
    })

    let data = await Promise.all(result.data.map(async (p: any) => ({
      ...(await this.serialize(p, user)),
      commentsCount: await this.commentRepo.countDocument({ filter: { postId: p._id } })
    })))
    return { data, meta: result.meta }
  }

  async getPost(user: HydratedDocument<IUser>, postId: string) {
    let post = await this.getPostOrThrow(postId)
    await this.checkCanView(user, post)

    let result = await this.postRepo.findById({
      id: postId,
      options: { populate: [{ path: "createdBy", select: AUTHOR_FIELDS }] }
    }) as HydratedDocument<IPost>

    let data: any = await this.serialize(result, user)
    data.commentsCount = await this.commentRepo.countDocument({ filter: { postId: post._id, parentId: null } })
    data.repliesCount = await this.commentRepo.countDocument({ filter: { postId: post._id, parentId: { $ne: null } } })
    return data
  }

  async updatePost(user: HydratedDocument<IUser>, postId: string, data: updatePostDTO, files: Express.Multer.File[] = []) {
    let post = await this.getPostOrThrow(postId)
    this.checkOwner(user, post, "update")

    let toRemove = (data.removeAttachments || []).filter((key) => post.attachments.includes(key))
    let presigned = await this.checkPresignedKeys(user, data.attachmentKeys)
    let remaining = post.attachments.filter((key) => !toRemove.includes(key))

    if (remaining.length + files.length + presigned.length > MAX_ATTACHMENTS) throw new BadRequestException(`max ${MAX_ATTACHMENTS} attachments`)

    let content = data.content ?? post.content
    if (!content && !remaining.length && !files.length && !presigned.length) {
      throw new BadRequestException("a post needs content or at least one attachment")
    }

    let uploaded = files.length ? await s3Service.uploadFiles({ files, path: this.postsPath(user._id) }) : []

    let updated = await this.postRepo.findByIdAndUpdate({
      id: post._id,
      update: {
        $set: {
          ...(data.content !== undefined ? { content: data.content } : {}),
          ...(data.availability !== undefined ? { availability: data.availability } : {}),
          attachments: [...remaining, ...uploaded, ...presigned]
        }
      }
    })

    if (toRemove.length) await s3Service.deleteFiles(toRemove).catch(() => { })
    return await this.serialize(updated, user)
  }

  async deletePost(user: HydratedDocument<IUser>, postId: string) {
    let post = await this.getPostOrThrow(postId)
    this.checkOwner(user, post, "delete")

    await this.commentRepo.deleteMany({ filter: { postId: post._id } })
    await notificationService.deleteByPost(post._id)
    await this.postRepo.deleteOne({ filter: { _id: post._id } })
    if (post.attachments?.length) await s3Service.deleteFiles(post.attachments).catch(() => { })
    return {}
  }

  async reactPost(user: HydratedDocument<IUser>, postId: string, type: reactEnum = reactEnum.like) {
    let post = await this.getPostOrThrow(postId)
    await this.checkCanView(user, post)

    let result = applyReact(post.reacts, user._id, type)
    post.markModified("reacts")
    await post.save()

    if (result.action != "removed" && post.createdBy.toString() != user.id) {
      emitToUser(post.createdBy.toString(), "post_reacted", {
        postId: post._id, userId: user._id, name: `${user.firstName} ${user.lastName}`, react: reactEnum[type]
      }).catch(() => { })
    }

    return {
      action: result.action,
      myReact: result.type === null ? null : reactEnum[result.type],
      reacts: summarizeReacts(post.reacts, user._id)
    }
  }

  async getPostReacts(user: HydratedDocument<IUser>, postId: string) {
    let post = await this.getPostOrThrow(postId)
    await this.checkCanView(user, post)

    let users = await this.userRepo.find({
      filter: { _id: { $in: post.reacts.map((r) => r.userId) } },
      projection: AUTHOR_FIELDS
    })
    let data = await Promise.all(post.reacts.map(async (r) => {
      let u = users.find((x) => x._id.toString() == r.userId.toString())
      return { user: await withImageUrl(u), react: reactEnum[r.type] }
    }))
    return { summary: summarizeReacts(post.reacts, user._id), users: data }
  }
}

export const postService = new PostService()
