import { HydratedDocument, Types } from "mongoose"
import { IFriendRequest, IUser } from "../../common/interface"
import { friendRequestRepo, FriendRequestRepository, userRepo, UserRepository } from "../../common/repository"
import { BadRequestException, ConflictException, ForbiddenException, NotFoundException } from "../../common/exceptions/application.exception"
import { emitToUser, fcmService } from "../../common/services"
import { withImageUrl, withImageUrls } from "../../common/utils/assets.helper"

const USER_FIELDS = "firstName lastName image bio"

class FriendService {
  private readonly friendRequestRepo: FriendRequestRepository
  private readonly userRepo: UserRepository

  constructor() {
    this.friendRequestRepo = friendRequestRepo
    this.userRepo = userRepo
  }

  private isFriend(user: HydratedDocument<IUser>, otherId: Types.ObjectId | string) {
    return (user.friends || []).some((id) => id.toString() == otherId.toString())
  }

  private async getActiveUser(userId: string): Promise<HydratedDocument<IUser>> {
    let user = await this.userRepo.findById({ id: userId }) as HydratedDocument<IUser> | null
    if (!user || user.deletedAt) throw new NotFoundException("user not found")
    return user
  }

  private async getRequestOrThrow(requestId: string): Promise<HydratedDocument<IFriendRequest>> {
    let request = await this.friendRequestRepo.findById({ id: requestId }) as HydratedDocument<IFriendRequest> | null
    if (!request) throw new NotFoundException("friend request not found")
    return request
  }

  async sendRequest(user: HydratedDocument<IUser>, userId: string) {
    if (user.id == userId) throw new BadRequestException("you can't send a friend request to yourself")
    let target = await this.getActiveUser(userId)
    if (this.isFriend(user, target._id)) throw new ConflictException("you are already friends")

    let existing = await this.friendRequestRepo.findOne({
      filter: {
        $or: [
          { senderId: user._id, receiverId: target._id },
          { senderId: target._id, receiverId: user._id }
        ]
      }
    }) as HydratedDocument<IFriendRequest> | null

    if (existing) {
      if (existing.senderId.toString() == user.id) throw new ConflictException("friend request already sent")
      throw new ConflictException("this user already sent you a friend request , accept it instead")
    }

    let request = await this.friendRequestRepo.create({ data: { senderId: user._id, receiverId: target._id } })

    let name = `${user.firstName} ${user.lastName}`
    emitToUser(target.id, "friend_request", { requestId: request._id, from: { _id: user._id, name } }).catch(() => { })
    fcmService.sendToUser({ userId: target.id, title: "Friend request", body: `${name} sent you a friend request`, data: { requestId: request.id } }).catch(() => { })

    return request
  }

  async getRequests(user: HydratedDocument<IUser>, { type = "received", page, limit }: { type?: "received" | "sent", page?: number, limit?: number }) {
    let received = type == "received"
    let result = await this.friendRequestRepo.pagination({
      filter: received ? { receiverId: user._id } : { senderId: user._id },
      options: {
        sort: { createdAt: -1 },
        populate: [{ path: received ? "senderId" : "receiverId", select: USER_FIELDS }]
      },
      ...(page ? { page } : {}),
      ...(limit ? { limit } : {})
    })

    let data = await Promise.all(result.data.map(async (r: any) => {
      let key = received ? "senderId" : "receiverId"
      return { ...r, [key]: await withImageUrl(r[key]) }
    }))
    return { data, meta: result.meta }
  }

  async getFriends(user: HydratedDocument<IUser>, { page, limit }: { page?: number, limit?: number }) {
    let result = await this.userRepo.pagination({
      filter: { _id: { $in: user.friends || [] }, deletedAt: { $exists: false } },
      projection: USER_FIELDS,
      options: { sort: { firstName: 1 } },
      ...(page ? { page } : {}),
      ...(limit ? { limit } : {})
    })
    return { data: await withImageUrls(result.data as any[]), meta: result.meta }
  }

  async proceedRequest(user: HydratedDocument<IUser>, requestId: string, action: "accept" | "reject") {
    let request = await this.getRequestOrThrow(requestId)
    if (request.receiverId.toString() != user.id) throw new ForbiddenException("only the receiver can accept or reject this request")

    await this.friendRequestRepo.deleteOne({ filter: { _id: request._id } })

    if (action == "accept") {
      await this.userRepo.updateOne({ filter: { _id: user._id }, update: { $addToSet: { friends: request.senderId } } })
      await this.userRepo.updateOne({ filter: { _id: request.senderId }, update: { $addToSet: { friends: user._id } } })

      let name = `${user.firstName} ${user.lastName}`
      emitToUser(request.senderId.toString(), "friend_request_accepted", { userId: user._id, name }).catch(() => { })
      fcmService.sendToUser({ userId: request.senderId.toString(), title: "Friend request", body: `${name} accepted your friend request` }).catch(() => { })
    }
    return { action }
  }

  async cancelRequest(user: HydratedDocument<IUser>, requestId: string) {
    let request = await this.getRequestOrThrow(requestId)
    if (request.senderId.toString() != user.id) throw new ForbiddenException("only the sender can cancel this request")
    await this.friendRequestRepo.deleteOne({ filter: { _id: request._id } })
    return {}
  }

  async unfriend(user: HydratedDocument<IUser>, userId: string) {
    if (!this.isFriend(user, userId)) throw new BadRequestException("this user is not your friend")
    await this.userRepo.updateOne({ filter: { _id: user._id }, update: { $pull: { friends: userId } } })
    await this.userRepo.updateOne({ filter: { _id: userId }, update: { $pull: { friends: user._id } } })
    return {}
  }
}

export const friendService = new FriendService()
