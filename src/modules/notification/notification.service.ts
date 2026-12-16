import { HydratedDocument, Types } from "mongoose"
import { IUser } from "../../common/interface"
import { notificationRepo, NotificationRepository } from "../../common/repository"
import { NotFoundException } from "../../common/exceptions/application.exception"
import { notificationTypeEnum } from "../../common/enum"
import { emitToUser, fcmService } from "../../common/services"

class NotificationService {
  private readonly notificationRepo: NotificationRepository

  constructor() {
    this.notificationRepo = notificationRepo
  }

  async notify({ recipientId, senderId, type, postId, commentId, senderName }: {
    recipientId: Types.ObjectId,
    senderId: Types.ObjectId,
    type: notificationTypeEnum,
    postId: Types.ObjectId,
    commentId: Types.ObjectId,
    senderName: string
  }) {
    if (recipientId.toString() == senderId.toString()) return null

    let notification = await this.notificationRepo.create({
      data: {
        recipientId,
        senderId,
        type,
        postId,
        commentId,
        message: type == notificationTypeEnum.reply
          ? `${senderName} replied to your comment`
          : `${senderName} commented on your post`
      }
    })

    let payload = notification.toJSON()
    emitToUser(recipientId.toString(), "notification", payload).catch(() => { })
    fcmService.sendToUser({
      userId: recipientId.toString(),
      title: "Social App",
      body: payload.message,
      data: { notificationId: notification.id, postId: postId.toString(), commentId: commentId.toString() }
    }).catch(() => { })

    return notification
  }

  async getMyNotifications(user: HydratedDocument<IUser>, { page, limit, unseenOnly }: { page?: number, limit?: number, unseenOnly?: boolean }) {
    let result = await this.notificationRepo.pagination({
      filter: { recipientId: user._id, ...(unseenOnly ? { isSeen: false } : {}) },
      options: {
        sort: { createdAt: -1 },
        populate: [{ path: "senderId", select: "firstName lastName image" }]
      },
      ...(page ? { page } : {}),
      ...(limit ? { limit } : {})
    })

    let unseenCount = await this.notificationRepo.countDocument({
      filter: { recipientId: user._id, isSeen: false }
    })

    return { ...result, unseenCount }
  }

  async getUnseenCount(user: HydratedDocument<IUser>) {
    let unseenCount = await this.notificationRepo.countDocument({
      filter: { recipientId: user._id, isSeen: false }
    })
    return { unseenCount }
  }

  async markAsSeen(user: HydratedDocument<IUser>, notificationId: string) {
    let notification = await this.notificationRepo.findOneAndUpdate({
      filter: { _id: notificationId, recipientId: user._id },
      update: { $set: { isSeen: true, seenAt: new Date() } }
    })
    if (!notification) throw new NotFoundException("notification not found")
    return notification
  }

  async markAllAsSeen(user: HydratedDocument<IUser>) {
    let result = await this.notificationRepo.updateMany({
      filter: { recipientId: user._id, isSeen: false },
      update: { $set: { isSeen: true, seenAt: new Date() } }
    })
    return { updatedCount: result.modifiedCount }
  }

  async deleteNotification(user: HydratedDocument<IUser>, notificationId: string) {
    let result = await this.notificationRepo.deleteOne({
      filter: { _id: notificationId, recipientId: user._id }
    })
    if (!result.deletedCount) throw new NotFoundException("notification not found")
    return {}
  }

  async deleteAllNotifications(user: HydratedDocument<IUser>) {
    let result = await this.notificationRepo.deleteMany({ filter: { recipientId: user._id } })
    return { deletedCount: result.deletedCount }
  }

  async deleteByPost(postId: Types.ObjectId) {
    await this.notificationRepo.deleteMany({ filter: { postId } })
  }

  async deleteByComments(commentIds: Types.ObjectId[]) {
    if (!commentIds.length) return
    await this.notificationRepo.deleteMany({ filter: { commentId: { $in: commentIds } } })
  }
}

export const notificationService = new NotificationService()
