import { defaultFieldResolver, GraphQLError, GraphQLSchema } from "graphql"
import { getDirective, MapperKind, mapSchema } from "@graphql-tools/utils"
import { roleEnum } from "../../common/enum"
import { GQLContext, toGraphQLError } from "./graphql.context"

const ROLES: Record<string, roleEnum> = { USER: roleEnum.user, ADMIN: roleEnum.admin }

export const authDirective = (schema: GraphQLSchema): GraphQLSchema => {
  return mapSchema(schema, {
    [MapperKind.OBJECT_FIELD]: (field) => {
      let directive = getDirective(schema, field, "auth")?.[0]
      if (!directive) return field

      let allowed: roleEnum[] | null = directive.roles ? directive.roles.map((r: string) => ROLES[r]) : null
      let resolve = field.resolve ?? defaultFieldResolver

      field.resolve = async (parent, args, ctx: GQLContext, info) => {
        if (!ctx.user) {
          throw new GraphQLError(ctx.authError?.message || "missing authorization header", {
            extensions: { code: "UNAUTHENTICATED", status: 401 }
          })
        }
        if (allowed && !allowed.includes(ctx.user.role)) {
          throw new GraphQLError("you are not allowed to access this field", {
            extensions: { code: "FORBIDDEN", status: 403 }
          })
        }
        try {
          return await resolve(parent, args, ctx, info)
        } catch (error) {
          throw toGraphQLError(error)
        }
      }
      return field
    }
  })
}
