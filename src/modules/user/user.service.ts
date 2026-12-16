import { HydratedDocument, Types } from "mongoose"
import { IUser } from "../../common/interface"
import { userRepo, UserRepository } from "../../common/repository"
import { BadRequestException, ConflictException, NotFoundException } from "../../common/exceptions/application.exception"
import { decrypting, encrypting, myCompare, myHash } from "../../common/security"
import { providerEnum } from "../../common/enum"
import { updatePasswordDTO, updateProfileDTO } from "./dto/user.dto"
import { cacheService, fcmService, s3Service } from "../../common/services"
import { withImageUrls } from "../../common/utils/assets.helper"

const PUBLIC_FIELDS = "firstName lastName image bio isPrivate"

const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

class UserService {
  private readonly userRepo: UserRepository

  constructor() {
    this.userRepo = userRepo
  }

  private isFollowing(user: HydratedDocument<IUser>, targetId: Types.ObjectId | string) {
    return user.following.some((id) => id.toString() == targetId.toString())
  }

  private async getActiveUser(userId: string): Promise<HydratedDocument<IUser>> {
    let user = await this.userRepo.findById({ id: userId }) as HydratedDocument<IUser> | null
    if (!user || user.deletedAt) throw new NotFoundException("user not found")
    return user
  }

  private profilePath = (userId: string) => `users/${userId}/profile`
  private presignKey = (userId: string) => `presign::profile::${userId}`

  private async formatProfile(user: HydratedDocument<IUser>) {
    let data: any = user.toJSON()
    data.image = await s3Service.toUrl(data.image)
    data.friendsCount = (user.friends || []).length
    if (data.phone) {
      try { data.phone = decrypting(data.phone) } catch { }
    }
    data.followersCount = user.followers.length
    data.followingCount = user.following.length
    return data
  }

  async getMyProfile(user: HydratedDocument<IUser>) {
    let data = await this.formatProfile(user)
    data.followRequestsCount = user.followRequests.length
    delete data.followRequests
    return data
  }

  async getUserProfile(viewer: HydratedDocument<IUser>, userId: string) {
    if (viewer._id.toString() == userId) return this.getMyProfile(viewer)

    let user = await this.getActiveUser(userId)
    let canSeeAll = !user.isPrivate || this.isFollowing(viewer, user._id)

    let base = {
      _id: user._id,
      fullName: `${user.firstName} ${user.lastName}`,
      image: await s3Service.toUrl(user.image),
      bio: user.bio,
      isPrivate: user.isPrivate,
      followersCount: user.followers.length,
      followingCount: user.following.length,
      isFollowing: this.isFollowing(viewer, user._id),
      requestSent: user.followRequests.some((id) => id.toString() == viewer._id.toString())
    }

    if (!canSeeAll) return { ...base, message: "this account is private" }

    return {
      ...base,
      gender: user.gender,
      DOB: user.DOB,
      createdAt: user.createdAt
    }
  }

  async updateProfile(user: HydratedDocument<IUser>, data: updateProfileDTO) {
    let { fullName, phone, ...rest } = data
    if (fullName) user.set("fullName", fullName)
    if (phone) user.phone = encrypting(phone)
    user.set(rest)
    await user.save()
    return this.getMyProfile(user)
  }

  async updatePassword(user: HydratedDocument<IUser>, { oldPassword, password }: updatePasswordDTO) {
    if (user.provider != providerEnum.system) throw new BadRequestException("this account uses google sign-in")
    if (!await myCompare({ plainText: oldPassword, hashedText: user.password })) {
      throw new BadRequestException("old password is wrong")
    }
    await user.updateOne({
      $set: { password: await myHash(password.trim()), changedAt: Date.now() }
    })
    return {}
  }

  async follow(user: HydratedDocument<IUser>, userId: string) {
    if (user._id.toString() == userId) throw new BadRequestException("you can't follow yourself")
    let target = await this.getActiveUser(userId)

    if (this.isFollowing(user, target._id)) throw new ConflictException("you already follow this user")

    if (target.isPrivate) {
      if (target.followRequests.some((id) => id.toString() == user._id.toString())) {
        throw new ConflictException("follow request already sent")
      }
      await target.updateOne({ $addToSet: { followRequests: user._id } })
      return { status: "requested" }
    }

    await this.addFollow(user._id, target._id)
    return { status: "following" }
  }

  async unfollow(user: HydratedDocument<IUser>, userId: string) {
    if (user._id.toString() == userId) throw new BadRequestException("you can't unfollow yourself")
    let target = await this.getActiveUser(userId)

    let following = this.isFollowing(user, target._id)
    let requested = target.followRequests.some((id) => id.toString() == user._id.toString())
    if (!following && !requested) throw new BadRequestException("you don't follow this user")

    await this.userRepo.updateOne({
      filter: { _id: target._id },
      update: { $pull: { followers: user._id, followRequests: user._id } }
    })
    await this.userRepo.updateOne({
      filter: { _id: user._id },
      update: { $pull: { following: target._id } }
    })
    return {}
  }

  async removeFollower(user: HydratedDocument<IUser>, userId: string) {
    if (!user.followers.some((id) => id.toString() == userId)) throw new NotFoundException("this user doesn't follow you")
    await this.userRepo.updateOne({ filter: { _id: user._id }, update: { $pull: { followers: userId } } })
    await this.userRepo.updateOne({ filter: { _id: userId }, update: { $pull: { following: user._id } } })
    return {}
  }

  async getFollowRequests(user: HydratedDocument<IUser>) {
    let data = await this.userRepo.findById({
      id: user._id,
      projection: { followRequests: 1 },
      options: { populate: [{ path: "followRequests", select: PUBLIC_FIELDS }] }
    }) as any
    return await withImageUrls(data?.followRequests ?? [])
  }

  async acceptFollowRequest(user: HydratedDocument<IUser>, userId: string) {
    if (!user.followRequests.some((id) => id.toString() == userId)) throw new NotFoundException("follow request not found")
    await this.userRepo.updateOne({ filter: { _id: user._id }, update: { $pull: { followRequests: userId } } })
    await this.addFollow(new Types.ObjectId(userId), user._id)
    return {}
  }

  async rejectFollowRequest(user: HydratedDocument<IUser>, userId: string) {
    if (!user.followRequests.some((id) => id.toString() == userId)) throw new NotFoundException("follow request not found")
    await this.userRepo.updateOne({ filter: { _id: user._id }, update: { $pull: { followRequests: userId } } })
    return {}
  }

  async getFollowList(viewer: HydratedDocument<IUser>, userId: string, list: "followers" | "following", page = 1, limit = 20) {
    let target = viewer._id.toString() == userId ? viewer : await this.getActiveUser(userId)
    let isMe = viewer._id.toString() == target._id.toString()
    if (target.isPrivate && !isMe && !this.isFollowing(viewer, target._id)) {
      throw new BadRequestException("this account is private")
    }
    let result = await this.userRepo.pagination({
      filter: { _id: { $in: target[list] } },
      projection: PUBLIC_FIELDS,
      page,
      limit
    })
    return { data: await withImageUrls(result.data as any[]), meta: result.meta }
  }

  private async addFollow(followerId: Types.ObjectId, followedId: Types.ObjectId) {
    await this.userRepo.updateOne({ filter: { _id: followedId }, update: { $addToSet: { followers: followerId } } })
    await this.userRepo.updateOne({ filter: { _id: followerId }, update: { $addToSet: { following: followedId } } })
  }

  async search(user: HydratedDocument<IUser>, { q, page, limit }: { q: string, page?: number, limit?: number }) {
    let words = q.split(/\s+/).filter(Boolean).map((w) => new RegExp(escapeRegex(w), "i"))
    let result = await this.userRepo.pagination({
      filter: {
        _id: { $ne: user._id },
        deletedAt: { $exists: false },
        confirmEmail: true,

        $and: words.map((rgx) => ({ $or: [{ firstName: rgx }, { lastName: rgx }] }))
      },
      projection: PUBLIC_FIELDS,
      options: { sort: { firstName: 1 } },
      ...(page ? { page } : {}),
      ...(limit ? { limit } : {})
    })
    return { data: await withImageUrls(result.data as any[]), meta: result.meta }
  }

  async suggestions(user: HydratedDocument<IUser>, limit = 10) {
    let exclude = [user._id, ...user.following]
    let baseFilter = { _id: { $nin: exclude }, deletedAt: { $exists: false }, confirmEmail: true }

    let friendsOfFriends = user.following.length
      ? (await this.userRepo.pagination({
        filter: { ...baseFilter, followers: { $in: user.following } },
        projection: PUBLIC_FIELDS,
        limit
      })).data
      : []

    let result: any[] = [...friendsOfFriends]
    if (result.length < limit) {
      let taken = result.map((u: any) => u._id)
      let others = await this.userRepo.pagination({
        filter: { ...baseFilter, _id: { $nin: [...exclude, ...taken] } },
        projection: PUBLIC_FIELDS,
        options: { sort: { createdAt: -1 } },
        limit: limit - result.length
      })
      result.push(...others.data)
    }
    return await withImageUrls(result)
  }

  async updatePrivacy(user: HydratedDocument<IUser>, isPrivate: boolean) {
    if (!isPrivate && user.followRequests.length) {
      let pending = [...user.followRequests]
      await this.userRepo.updateOne({
        filter: { _id: user._id },
        update: { $addToSet: { followers: { $each: pending } }, $set: { followRequests: [] } }
      })
      await this.userRepo.updateMany({
        filter: { _id: { $in: pending } },
        update: { $addToSet: { following: user._id } }
      })
    }
    await user.updateOne({ $set: { isPrivate } })
    return { isPrivate }
  }

  private async replaceImage(user: HydratedDocument<IUser>, key: string) {
    let old = user.image
    await user.updateOne({ $set: { image: key } })
    user.image = key
    if (old && !old.startsWith("http") && old != key) await s3Service.deleteFile(old).catch(() => { })
    return { image: await s3Service.toUrl(key) }
  }

  async uploadProfileImage(user: HydratedDocument<IUser>, file?: Express.Multer.File) {
    if (!file) throw new BadRequestException("image file is required (form-data field: image)")
    let key = await s3Service.uploadFile({ file, path: this.profilePath(user.id) })
    return await this.replaceImage(user, key)
  }

  async createProfileImageUploadUrl(user: HydratedDocument<IUser>, { originalname, contentType }: { originalname: string, contentType: string }) {
    let result = await s3Service.createUploadPresignedUrl({ path: this.profilePath(user.id), originalname, contentType })
    await cacheService.set({ key: this.presignKey(user.id), value: result.key, ttl: result.expiresIn + 60 })
    return result
  }

  async confirmProfileImage(user: HydratedDocument<IUser>, key: string) {
    let expected = await cacheService.get({ key: this.presignKey(user.id) })
    if (!expected || expected != key) throw new BadRequestException("invalid or expired upload key , request a new upload url")
    if (!await s3Service.exists(key)) throw new BadRequestException("the file was not uploaded to S3 yet")
    await cacheService.del({ keys: [this.presignKey(user.id)] })
    return await this.replaceImage(user, key)
  }

  async deleteProfileImage(user: HydratedDocument<IUser>) {
    if (!user.image) throw new NotFoundException("you don't have a profile image")
    let old = user.image
    await user.updateOne({ $unset: { image: 1 } })
    if (!old.startsWith("http")) await s3Service.deleteFile(old).catch(() => { })
    return {}
  }

  async saveFcmToken(user: HydratedDocument<IUser>, token: string) {
    await fcmService.saveToken(user.id, token)
    return {}
  }

  async removeFcmToken(user: HydratedDocument<IUser>, token: string) {
    await fcmService.removeToken(user.id, token)
    return {}
  }

  async deleteAccount(user: HydratedDocument<IUser>) {
    await user.updateOne({ $set: { deletedAt: new Date(), changedAt: Date.now() } })
    return {}
  }
}

export const userService = new UserService()
