import type { Server } from "socket.io"
import { cacheService } from "./cache.service"

let io: Server | null = null

export const setIO = (server: Server) => { io = server }
export const getIO = (): Server | null => io
export const userRoom = (userId: string) => `user:${userId}`
export const getUserSocketsKey = (userId: string) => `socket::user::${userId}`
export const getLastSeenKey = (userId: string) => `lastSeen::user::${userId}`

export const emitToUser = async (userId: string, event: string, payload: any) => {
  if (!io) return
  io.to(userRoom(userId)).emit(event, payload)
}

export const isUserOnline = async (userId: string): Promise<boolean> => {
  return (await cacheService.exists({ key: getUserSocketsKey(userId) })) > 0
}

export const getLastSeen = async (userId: string): Promise<string | null> => {
  let value = await cacheService.get({ key: getLastSeenKey(userId) })
  return value ? String(value) : null
}
