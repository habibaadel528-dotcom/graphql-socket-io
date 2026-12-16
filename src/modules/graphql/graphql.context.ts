import type { Request } from "express"
import type { HydratedDocument } from "mongoose"
import { GraphQLError } from "graphql"
import { z, ZodType } from "zod"
import { IUser } from "../../common/interface"
import { decodeToken } from "../../common/security"
import { userRepo } from "../../common/repository"

export interface GQLContext {
  user: HydratedDocument<IUser> | null
  authError: { message: string, status: number } | null
  loadUser: (id: string) => Promise<any | null>
}

const USER_FIELDS = "firstName lastName image bio isPrivate gender DOB followers following friends deletedAt"

const createUserLoader = () => {
  let cache = new Map<string, Promise<any | null>>()
  let queue: { id: string, resolve: (v: any) => void, reject: (e: any) => void }[] = []

  const flush = async () => {
    let batch = queue
    queue = []
    try {
      let ids = [...new Set(batch.map((b) => b.id))]
      let users = await userRepo.find({ filter: { _id: { $in: ids } }, projection: USER_FIELDS })
      for (let item of batch) {
        let found = users.find((u: any) => u._id.toString() == item.id)
        item.resolve(found && !found.deletedAt ? found : null)
      }
    } catch (error) {
      batch.forEach((item) => item.reject(error))
    }
  }

  return (id: string): Promise<any | null> => {
    let key = id.toString()
    if (!cache.has(key)) {
      cache.set(key, new Promise((resolve, reject) => {
        if (!queue.length) process.nextTick(flush)
        queue.push({ id: key, resolve, reject })
      }))
    }
    return cache.get(key)!
  }
}

export const buildContext = async (req: Request): Promise<GQLContext> => {
  let base = { loadUser: createUserLoader() }
  let authorization = req.headers.authorization
  if (!authorization) return { ...base, user: null, authError: null }
  try {
    let { user } = await decodeToken({ authorization })
    return { ...base, user, authError: null }
  } catch (error: any) {
    return { ...base, user: null, authError: { message: error.message, status: error.status ?? 401 } }
  }
}

export const validateArgs = <T extends ZodType>(schema: T, args: unknown): z.infer<T> => {
  let { success, data, error } = schema.safeParse(args)
  if (!success) {
    throw new GraphQLError("validation error", {
      extensions: { code: "BAD_USER_INPUT", status: 400, issues: error?.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }
    })
  }
  return data as z.infer<T>
}

const CODES: Record<number, string> = {
  400: "BAD_USER_INPUT",
  401: "UNAUTHENTICATED",
  403: "FORBIDDEN",
  404: "NOT_FOUND",
  409: "CONFLICT"
}

export const toGraphQLError = (error: any) => {
  if (error instanceof GraphQLError) return error
  let status = error.status ?? 500
  return new GraphQLError(status == 500 ? "something went wrong" : error.message, {
    extensions: { code: CODES[status] || "INTERNAL_SERVER_ERROR", status }
  })
}
