import type { Server as HttpServer } from "node:http"
import { Server, Socket } from "socket.io"
import { ZodType } from "zod"
import { HydratedDocument } from "mongoose"
import { IUser } from "../../common/interface"
import { decodeToken } from "../../common/security"
import { userRepo } from "../../common/repository"
import { cacheService, getLastSeenKey, getUserSocketsKey, isUserOnline, getLastSeen, setIO, userRoom } from "../../common/services"
import { UnAuthorizedException } from "../../common/exceptions/application.exception"
import { origins } from "../../config/config.service"
import { postService } from "../post/post.service"
import { notificationService } from "../notification/notification.service"
import { chatService } from "../chat/chat.service"
import * as rv from "./realtime.validation"

type Handler = (socket: Socket, data: any) => Promise<any>

const on = (socket: Socket, event: string, schema: ZodType | null, handler: Handler) => {
  socket.on(event, async (payload: any, ack?: (res: any) => void) => {
    try {
      let data = payload
      if (schema) {
        let result = schema.safeParse(payload ?? {})
        if (!result.success) {
          let error = { event, status: 400, message: "validation error", issues: result.error.issues }
          socket.emit("custom_error", error)
          if (typeof ack == "function") ack({ ok: false, ...error })
          return
        }
        data = result.data
      }
      let result = await handler(socket, data)
      if (typeof ack == "function") ack({ ok: true, data: result })
    } catch (err: any) {
      let error = { event, status: err.status ?? 500, message: err.message || "something went wrong" }
      socket.emit("custom_error", error)
      if (typeof ack == "function") ack({ ok: false, ...error })
    }
  })
}

const readToken = (socket: Socket): string | undefined => {
  let raw = socket.handshake.auth?.token || socket.handshake.auth?.authorization || socket.handshake.headers.authorization
  if (!raw || typeof raw != "string") return undefined
  return raw.startsWith("Bearer ") ? raw : `Bearer ${raw}`
}

const currentUser = async (socket: Socket): Promise<HydratedDocument<IUser>> => {
  let user = await userRepo.findById({ id: socket.data.userId }) as HydratedDocument<IUser> | null
  if (!user || user.deletedAt) throw new UnAuthorizedException("account not found")
  return user
}

export const initRealtime = async (httpServer: HttpServer) => {
  const io = new Server(httpServer, {
    cors: { origin: origins.length ? origins : "*" }
  })
  setIO(io)

  let oldKeys = await cacheService.keys({ prefix: getUserSocketsKey("") }).catch(() => [] as string[])
  if (oldKeys.length) await cacheService.del({ keys: oldKeys })

  const notifyContacts = async (user: HydratedDocument<IUser>, event: string, payload: any) => {
    try {
      let contacts = await chatService.getContactIds(user)
      if (contacts.length) io.to(contacts.map(userRoom)).emit(event, payload)
    } catch (error: any) {
      console.log(`presence error: ${error.message}`)
    }
  }

  io.use(async (socket, next) => {
    try {
      let { user } = await decodeToken({ authorization: readToken(socket) })
      socket.data.userId = user._id.toString()
      socket.data.name = `${user.firstName} ${user.lastName}`
      next()
    } catch (err: any) {
      next(new Error(err.message || "unauthorized"))
    }
  })

  io.on("connection", async (socket: Socket) => {
    let userId: string = socket.data.userId

    socket.join(userRoom(userId))

    on(socket, "send_message", rv.sendMessageSchema, async (s, { receiverId, content }) => {
      let user = await currentUser(s)
      await notifyTypingStopped(s, receiverId)
      return await chatService.sendMessage(user, receiverId, content)
    })

    const notifyTypingStopped = async (s: Socket, receiverId: string) => {
      s.to(userRoom(receiverId)).emit("user_typing", { userId, isTyping: false })
    }

    on(socket, "typing", rv.typingSchema, async (s, { receiverId, isTyping }) => {
      if (receiverId == userId) return {}
      io.to(userRoom(receiverId)).emit("user_typing", { userId, name: s.data.name, isTyping })
      return {}
    })

    on(socket, "stop_typing", rv.seenSchema, async (s, { userId: receiverId }) => {
      io.to(userRoom(receiverId)).emit("user_typing", { userId, name: s.data.name, isTyping: false })
      return {}
    })

    on(socket, "mark_seen", rv.seenSchema, async (s, { userId: otherId }) => {
      return await chatService.markSeen(await currentUser(s), otherId)
    })

    on(socket, "check_online", rv.checkOnlineSchema, async (s, { userIds }) => {
      return await Promise.all(userIds.map(async (id: string) => ({
        userId: id,
        isOnline: await isUserOnline(id),
        lastSeen: await getLastSeen(id)
      })))
    })

    on(socket, "join_post", rv.postRoomEvent, async (s, { postId }) => {
      let post = await postService.getPostOrThrow(postId)
      await postService.checkCanView(await currentUser(s), post)
      s.join(`post::${postId}`)
      return { joined: postId }
    })

    on(socket, "leave_post", rv.postRoomEvent, async (s, { postId }) => {
      s.leave(`post::${postId}`)
      return { left: postId }
    })

    on(socket, "typing_comment", rv.postRoomEvent, async (s, { postId }) => {
      s.to(`post::${postId}`).emit("typing_comment", { postId, user: { _id: userId, name: s.data.name } })
      return {}
    })

    on(socket, "react_post", rv.reactPostEvent, async (s, { postId, type }) => {
      let result = await postService.reactPost(await currentUser(s), postId, type)
      io.to(`post::${postId}`).emit("post_reacts_updated", { postId, reacts: { total: result.reacts.total, counts: result.reacts.counts } })
      return result
    })

    on(socket, "unseen_notifications", null, async (s) => {
      return await notificationService.getUnseenCount(await currentUser(s))
    })

    socket.on("disconnect", async () => {
      try {
        await cacheService.sRem({ key: getUserSocketsKey(userId), members: [socket.id] })
        let left = await cacheService.sCard({ key: getUserSocketsKey(userId) })
        if (left == 0) {
          let lastSeen = new Date().toISOString()
          await cacheService.set({ key: getLastSeenKey(userId), value: lastSeen })
          let user = await currentUser(socket).catch(() => null)
          if (user) await notifyContacts(user, "user_offline", { userId, lastSeen })
        }
      } catch { }
    })

    try {
      await cacheService.sAdd({ key: getUserSocketsKey(userId), members: [socket.id] })
      if (socket.disconnected) {
        await cacheService.sRem({ key: getUserSocketsKey(userId), members: [socket.id] })
        return
      }
      let openSockets = await cacheService.sCard({ key: getUserSocketsKey(userId) })
      if (openSockets == 1) {
        let user = await currentUser(socket).catch(() => null)
        if (user) await notifyContacts(user, "user_online", { userId })
      }
    } catch (error: any) {
      console.log(`presence error: ${error.message}`)
    }

    socket.emit("connected", { socketId: socket.id, userId })
  })

  return io
}
