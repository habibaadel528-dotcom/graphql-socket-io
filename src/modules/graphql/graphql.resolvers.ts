import { availabilityEnum, genderEnum, reactEnum, roleEnum } from "../../common/enum"
import { commentRepo, userRepo } from "../../common/repository"
import { getLastSeen, isUserOnline, s3Service } from "../../common/services"
import { summarizeReacts } from "../../common/utils"
import { GQLContext, validateArgs } from "./graphql.context"
import * as gv from "./graphql.validation"
import { userService } from "../user/user.service"
import { postService } from "../post/post.service"
import { commentService } from "../comment/comment.service"
import { chatService } from "../chat/chat.service"

const idOf = (value: any): string => (value?._id ?? value?.id ?? value).toString()

const toIso = (value: any): string | null => (value ? new Date(value).toISOString() : null)

const toEnumName = (value: any): string | null => {
  if (value === null || value === undefined) return null
  return String(value).replace(/([a-z])([A-Z])/g, "$1_$2").toUpperCase()
}

const availabilityValue = (name: string): availabilityEnum => ({ PUBLIC: availabilityEnum.public, FRIENDS: availabilityEnum.friends, ONLY_ME: availabilityEnum.onlyMe } as Record<string, availabilityEnum>)[name]!

const reactValue = (name: string): reactEnum => reactEnum[name.toLowerCase() as keyof typeof reactEnum]

const loadAuthor = async (value: any, ctx: GQLContext) => {
  if (value && typeof value == "object" && value.firstName) return value
  let user = await ctx.loadUser(idOf(value))
  if (!user) throw Object.assign(new Error("user not found"), { status: 404 })
  return user
}

const reactSummary = (value: any, ctx: GQLContext) => (Array.isArray(value) ? summarizeReacts(value, ctx.user?._id) : value)

export const resolvers = {
  Query: {
    me: async (_: any, __: any, ctx: GQLContext) => {
      return await userService.getMyProfile(ctx.user!)
    },

    profile: async (_: any, args: any, ctx: GQLContext) => {
      let { userId } = validateArgs(gv.userIdArgs, args)
      let profile: any = await userService.getUserProfile(ctx.user!, userId)
      let user = await ctx.loadUser(userId)
      return { ...(user?.toObject?.() ?? user ?? {}), ...profile, restricted: Boolean(profile.message) }
    },

    feed: async (_: any, args: any, ctx: GQLContext) => {
      let { pagination } = validateArgs(gv.paginationArgs, args)
      return await postService.getFeed(ctx.user!, pagination)
    },

    myPosts: async (_: any, args: any, ctx: GQLContext) => {
      let { pagination } = validateArgs(gv.paginationArgs, args)
      return await postService.getMyPosts(ctx.user!, pagination)
    },

    post: async (_: any, args: any, ctx: GQLContext) => {
      let { id } = validateArgs(gv.idArgs, args)
      return await postService.getPost(ctx.user!, id)
    },

    postComments: async (_: any, args: any, ctx: GQLContext) => {
      let { postId, pagination } = validateArgs(gv.postCommentsArgs, args)
      return await commentService.getPostComments(ctx.user!, postId, pagination)
    },

    searchUsers: async (_: any, args: any, ctx: GQLContext) => {
      let { q, pagination } = validateArgs(gv.searchArgs, args)
      return await userService.search(ctx.user!, { q, ...pagination })
    },

    conversations: async (_: any, args: any, ctx: GQLContext) => {
      let { pagination } = validateArgs(gv.paginationArgs, args)
      return await chatService.getConversations(ctx.user!, pagination)
    },

    messages: async (_: any, args: any, ctx: GQLContext) => {
      let { userId, pagination } = validateArgs(gv.messagesArgs, args)
      return await chatService.getHistory(ctx.user!, userId, pagination)
    },

    users: async (_: any, args: any, ctx: GQLContext) => {
      let { pagination } = validateArgs(gv.paginationArgs, args)
      return await userRepo.pagination({
        filter: { deletedAt: { $exists: false } },
        projection: "firstName lastName image bio isPrivate gender DOB followers following friends",
        options: { sort: { createdAt: -1 } },
        ...pagination
      })
    }
  },

  Mutation: {
    updateProfile: async (_: any, args: any, ctx: GQLContext) => {
      let { input } = validateArgs(gv.updateProfileArgs, args)
      let { gender, ...rest } = input
      let data: any = Object.fromEntries(Object.entries(rest).filter(([, v]) => v !== undefined && v !== null))
      if (gender) data.gender = gender == "MALE" ? genderEnum.male : genderEnum.female
      return await userService.updateProfile(ctx.user!, data)
    },

    createPost: async (_: any, args: any, ctx: GQLContext) => {
      let { input } = validateArgs(gv.createPostArgs, args)
      return await postService.createPost(ctx.user!, { content: input.content, availability: availabilityValue(input.availability) })
    },

    updatePost: async (_: any, args: any, ctx: GQLContext) => {
      let { id, input } = validateArgs(gv.updatePostArgs, args)
      return await postService.updatePost(ctx.user!, id, {
        ...(input.content !== undefined ? { content: input.content } : {}),
        ...(input.availability !== undefined ? { availability: availabilityValue(input.availability) } : {})
      })
    },

    deletePost: async (_: any, args: any, ctx: GQLContext) => {
      let { id } = validateArgs(gv.idArgs, args)
      await postService.deletePost(ctx.user!, id)
      return true
    },

    reactPost: async (_: any, args: any, ctx: GQLContext) => {
      let { postId, type } = validateArgs(gv.reactArgs, args)
      return await postService.reactPost(ctx.user!, postId, reactValue(type))
    },

    createComment: async (_: any, args: any, ctx: GQLContext) => {
      let { input } = validateArgs(gv.createCommentArgs, args)
      return await commentService.createComment(ctx.user!, input.postId, {
        content: input.content,
        ...(input.parentId ? { parentId: input.parentId } : {})
      })
    },

    deleteComment: async (_: any, args: any, ctx: GQLContext) => {
      let { id } = validateArgs(gv.idArgs, args)
      await commentService.deleteComment(ctx.user!, id)
      return true
    },

    sendMessage: async (_: any, args: any, ctx: GQLContext) => {
      let { input } = validateArgs(gv.sendMessageArgs, args)
      return await chatService.sendMessage(ctx.user!, input.receiverId, input.content)
    },

    markMessagesSeen: async (_: any, args: any, ctx: GQLContext) => {
      let { userId } = validateArgs(gv.userIdArgs, args)
      return await chatService.markSeen(ctx.user!, userId)
    }
  },

  User: {
    id: (p: any) => idOf(p),
    fullName: (p: any) => p.fullName ?? `${p.firstName} ${p.lastName}`,
    firstName: (p: any) => p.firstName ?? String(p.fullName ?? "").split(" ")[0],
    lastName: (p: any) => p.lastName ?? String(p.fullName ?? "").split(" ")[1] ?? "",
    image: async (p: any) => (p.image && !String(p.image).startsWith("http") ? await s3Service.toUrl(p.image) : p.image ?? null),
    isPrivate: (p: any) => Boolean(p.isPrivate),
    isOnline: async (p: any) => p.isOnline ?? await isUserOnline(idOf(p)),
    lastSeen: async (p: any) => p.lastSeen ?? await getLastSeen(idOf(p)),
    gender: (p: any) => (p.restricted || p.gender === undefined || p.gender === null ? null : toEnumName(genderEnum[p.gender])),
    DOB: (p: any) => (p.restricted ? null : toIso(p.DOB)?.slice(0, 10) ?? null),
    followersCount: (p: any) => p.followersCount ?? p.followers?.length ?? null,
    followingCount: (p: any) => p.followingCount ?? p.following?.length ?? null,
    friendsCount: (p: any) => p.friendsCount ?? p.friends?.length ?? null,
    isFollowing: (p: any, _: any, ctx: GQLContext) => ctx.user!.following.some((id) => id.toString() == idOf(p)),
    isFriend: (p: any, _: any, ctx: GQLContext) => (ctx.user!.friends || []).some((id) => id.toString() == idOf(p))
  },

  Me: {
    id: (p: any) => idOf(p),
    fullName: (p: any) => `${p.firstName} ${p.lastName}`,
    gender: (p: any) => (p.gender === undefined || p.gender === null ? null : toEnumName(genderEnum[p.gender])),
    DOB: (p: any) => toIso(p.DOB)?.slice(0, 10) ?? null,
    role: (p: any) => (p.role == roleEnum.admin ? "ADMIN" : "USER"),
    isPrivate: (p: any) => Boolean(p.isPrivate),
    friendsCount: (p: any) => p.friendsCount ?? 0,
    followRequestsCount: (p: any) => p.followRequestsCount ?? 0,
    createdAt: (p: any) => toIso(p.createdAt)
  },

  ReactSummary: {
    myReact: (p: any) => toEnumName(p.myReact),
    counts: (p: any) => Object.entries(p.counts || {}).map(([type, count]) => ({ type: toEnumName(type), count }))
  },

  ReactResult: {
    myReact: (p: any) => toEnumName(p.myReact),
    reacts: (p: any, _: any, ctx: GQLContext) => reactSummary(p.reacts, ctx)
  },

  Post: {
    id: (p: any) => idOf(p),
    availability: (p: any) => (typeof p.availability == "number" ? toEnumName(availabilityEnum[p.availability]) : toEnumName(p.availability)),
    attachments: async (p: any) => await Promise.all((p.attachments || []).map(async (a: string) => (a.startsWith("http") ? a : await s3Service.toUrl(a)))),
    author: async (p: any, _: any, ctx: GQLContext) => await loadAuthor(p.createdBy, ctx),
    reacts: (p: any, _: any, ctx: GQLContext) => reactSummary(p.reacts, ctx),
    commentsCount: async (p: any) => p.commentsCount ?? await commentRepo.countDocument({ filter: { postId: idOf(p) } }),
    comments: async (p: any, args: any, ctx: GQLContext) => {
      let { pagination } = validateArgs(gv.paginationArgs, args)
      return await commentService.getPostComments(ctx.user!, idOf(p), pagination)
    },
    createdAt: (p: any) => toIso(p.createdAt),
    updatedAt: (p: any) => toIso(p.updatedAt)
  },

  Comment: {
    id: (p: any) => idOf(p),
    postId: (p: any) => idOf(p.postId),
    parentId: (p: any) => (p.parentId ? idOf(p.parentId) : null),
    author: async (p: any, _: any, ctx: GQLContext) => await loadAuthor(p.createdBy, ctx),
    reacts: (p: any, _: any, ctx: GQLContext) => reactSummary(p.reacts, ctx),
    repliesCount: async (p: any) => p.repliesCount ?? await commentRepo.countDocument({ filter: { parentId: idOf(p) } }),
    replies: async (p: any, args: any, ctx: GQLContext) => {
      if (Array.isArray(p.replies) && !args.pagination) return p.replies
      let { pagination } = validateArgs(gv.paginationArgs, args)
      return (await commentService.getReplies(ctx.user!, idOf(p), pagination)).data
    },
    createdAt: (p: any) => toIso(p.createdAt)
  },

  Message: {
    id: (p: any) => idOf(p),
    sender: async (p: any, _: any, ctx: GQLContext) => await loadAuthor(p.senderId, ctx),
    receiver: async (p: any, _: any, ctx: GQLContext) => await loadAuthor(p.receiverId, ctx),
    isMine: (p: any, _: any, ctx: GQLContext) => idOf(p.senderId) == ctx.user!._id.toString(),
    seenAt: (p: any) => toIso(p.seenAt),
    createdAt: (p: any) => toIso(p.createdAt)
  },

  Conversation: {
    user: (p: any) => p.user,
    lastMessage: (p: any) => p.lastMessage
  }
} as const
