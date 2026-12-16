import { makeExecutableSchema } from "@graphql-tools/schema"
import { typeDefs } from "./graphql.typeDefs"
import { resolvers } from "./graphql.resolvers"
import { authDirective } from "./graphql.directives"

export const schema = authDirective(makeExecutableSchema({ typeDefs, resolvers: resolvers as any }))
