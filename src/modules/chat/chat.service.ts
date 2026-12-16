import { HydratedDocument, Types } from "mongoose"
import { IMessage, IUser } from "../../common/interface"
import { messageRepo, MessageRepository, userRepo, UserRepository } from "../../common/repository"
import { BadRequestException, NotFoundException } from "../../common/exceptions/application.exception"
import { emitToUser, isUserOnline, getLastSeen } from "../../common/services"
import { withImageUrl } from "../../common/utils/assets.helper"

const PEER_FIELDS = "firstName lastName image"

class ChatService {
  private readonly messageRepo: MessageRepository
  private readonly userRepo: UserRepository

  constructor() {
    this.messageRepo = messageRepo
    this.userRepo = userRepo
  }

  private between(a: Types.ObjectId | string, b: Types.ObjectId | string) {
    let x = new Types.ObjectId(a.toString())
    let y = new Types.ObjectId(b.toString())
    return { $or: [{ senderId: x, receiverId: y }, { senderId: y, receiverId: x }] }
  }

  async getActiveUser(userId: string): Promise<HydratedDocument<IUser>> {
    let user = await this.userRepo.findById({ id: userId }) as HydratedDocument<IUser> | null
    if (!user || user.deletedAt) throw new NotFoundException("user not found")
    return user
  }

  serialize(message: HydratedDocument<IMessage> | any) {
    let data: any = typeof message.toJSON == "function" ? message.toJSON() : { ...message }
    delete data.id
    delete data.__v
    return data
  }

  async sendMessage(sender: HydratedDocument<IUser>, receiverId: string, content: string) {
    if (sender._id.toString() == receiverId) throw new BadRequestException("you can't send a message to yourself")
    await this.getActiveUser(receiverId)

    let message = await this.messageRepo.create({
      data: { senderId: sender._id, receiverId: new Types.ObjectId(receiverId), content }
    })

    let payload = {
      ...this.serialize(message),
      sender: { _id: sender._id, firstName: sender.firstName, lastName: sender.lastName }
    }
    await emitToUser(receiverId, "new_message", payload)
    await emitToUser(sender._id.toString(), "message_sent", payload)
    return payload
  }

  async getHistory(user: HydratedDocument<IUser>, otherId: string, { page, limit }: { page?: number, limit?: number }) {
    if (user._id.toString() == otherId) throw new BadRequestException("invalid conversation")
    await this.getActiveUser(otherId)

    let result = await this.messageRepo.pagination({
      filter: this.between(user._id, otherId),
      options: { sort: { createdAt: -1, _id: -1 } },
      ...(page ? { page } : {}),
      ...(limit ? { limit } : {})
    })

    return { data: result.data.map((m) => this.serialize(m)).reverse(), meta: result.meta }
  }

  async markSeen(user: HydratedDocument<IUser>, otherId: string) {
    let seenAt = new Date()
    let result = await this.messageRepo.updateMany({
      filter: { senderId: new Types.ObjectId(otherId), receiverId: user._id, seenAt: null },
      update: { $set: { seenAt } }
    })
    if (result.modifiedCount) {
      await emitToUser(otherId, "messages_seen", { by: user._id, seenAt })
    }
    return { updatedCount: result.modifiedCount }
  }

  async getConversations(user: HydratedDocument<IUser>, { page = 1, limit = 20 }: { page?: number, limit?: number }) {
    let messages = await this.messageRepo.find({
      filter: { $or: [{ senderId: user._id }, { receiverId: user._id }] },
      options: { sort: { createdAt: -1, _id: -1 } }
    })

    let map = new Map<string, { lastMessage: any, unreadCount: number }>()
    for (let m of messages) {
      let peer = m.senderId.toString() == user._id.toString() ? m.receiverId.toString() : m.senderId.toString()
      if (!map.has(peer)) map.set(peer, { lastMessage: this.serialize(m), unreadCount: 0 })
      if (m.receiverId.toString() == user._id.toString() && !m.seenAt) map.get(peer)!.unreadCount++
    }

    let all = [...map.entries()]
    let slice = all.slice((page - 1) * limit, page * limit)
    let peers = await this.userRepo.find({ filter: { _id: { $in: slice.map(([id]) => id) } }, projection: PEER_FIELDS })

    let data = await Promise.all(slice.map(async ([peerId, info]) => {
      let peer = peers.find((p) => p._id.toString() == peerId)
      return {
        user: { ...(await withImageUrl(peer) as any), isOnline: await isUserOnline(peerId), lastSeen: await getLastSeen(peerId) },
        lastMessage: info.lastMessage,
        unreadCount: info.unreadCount
      }
    }))

    let totalPages = Math.ceil(all.length / limit)
    return {
      data,
      meta: { count: all.length, totalPages, currentPage: page, hasNextPage: page < totalPages, hasPreviousPage: page > 1, page }
    }
  }

  async getContactIds(user: HydratedDocument<IUser>): Promise<string[]> {
    let ids = new Set<string>()
    for (let id of [...(user.friends || []), ...(user.followers || []), ...(user.following || [])]) ids.add(id.toString())
    let partners = await this.messageRepo.find({
      filter: { $or: [{ senderId: user._id }, { receiverId: user._id }] },
      projection: { senderId: 1, receiverId: 1 },
      options: { limit: 500, sort: { createdAt: -1 } }
    })
    for (let m of partners) {
      ids.add(m.senderId.toString())
      ids.add(m.receiverId.toString())
    }
    ids.delete(user._id.toString())
    return [...ids]
  }
}

export const chatService = new ChatService()
