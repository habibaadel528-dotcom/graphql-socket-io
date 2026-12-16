export const typeDefs = `
  directive @auth(roles: [Role!]) on FIELD_DEFINITION

  enum Role {
    USER
    ADMIN
  }

  enum Gender {
    MALE
    FEMALE
  }

  enum Availability {
    PUBLIC
    FRIENDS
    ONLY_ME
  }

  enum ReactType {
    LIKE
    LOVE
    HAHA
    WOW
    SAD
    ANGRY
  }

  enum ErrorCode {
    UNAUTHENTICATED
    FORBIDDEN
    BAD_USER_INPUT
    NOT_FOUND
    CONFLICT
    INTERNAL_SERVER_ERROR
  }

  type Meta {
    count: Int!
    totalPages: Int!
    currentPage: Int!
    hasNextPage: Boolean!
    hasPreviousPage: Boolean!
  }

  type User {
    id: ID!
    firstName: String!
    lastName: String!
    fullName: String!
    image: String
    bio: String
    isPrivate: Boolean!
    isOnline: Boolean!
    lastSeen: String
    gender: Gender
    DOB: String
    followersCount: Int
    followingCount: Int
    friendsCount: Int
    isFollowing: Boolean
    isFriend: Boolean
  }

  type Me {
    id: ID!
    firstName: String!
    lastName: String!
    fullName: String!
    email: String!
    phone: String
    gender: Gender
    DOB: String
    bio: String
    image: String
    role: Role!
    isPrivate: Boolean!
    confirmEmail: Boolean
    followersCount: Int!
    followingCount: Int!
    friendsCount: Int!
    followRequestsCount: Int!
    createdAt: String
  }

  type UserPage {
    data: [User!]!
    meta: Meta!
  }

  type ReactCount {
    type: ReactType!
    count: Int!
  }

  type ReactSummary {
    total: Int!
    myReact: ReactType
    counts: [ReactCount!]!
  }

  type ReactResult {
    action: String!
    myReact: ReactType
    reacts: ReactSummary!
  }

  type Post {
    id: ID!
    content: String
    availability: Availability!
    attachments: [String!]!
    author: User!
    reacts: ReactSummary!
    commentsCount: Int!
    comments(pagination: PaginationInput): CommentPage!
    createdAt: String!
    updatedAt: String
  }

  type PostPage {
    data: [Post!]!
    meta: Meta!
  }

  type Comment {
    id: ID!
    content: String!
    postId: ID!
    parentId: ID
    author: User!
    reacts: ReactSummary!
    repliesCount: Int!
    replies(pagination: PaginationInput): [Comment!]!
    createdAt: String!
  }

  type CommentPage {
    data: [Comment!]!
    meta: Meta!
  }

  type Message {
    id: ID!
    content: String!
    sender: User!
    receiver: User!
    isMine: Boolean!
    seenAt: String
    createdAt: String!
  }

  type MessagePage {
    data: [Message!]!
    meta: Meta!
  }

  type Conversation {
    user: User!
    lastMessage: Message!
    unreadCount: Int!
  }

  type ConversationPage {
    data: [Conversation!]!
    meta: Meta!
  }

  type SeenResult {
    updatedCount: Int!
  }

  input PaginationInput {
    page: Int = 1
    limit: Int = 10
  }

  input UpdateProfileInput {
    fullName: String
    bio: String
    phone: String
    gender: Gender
    DOB: String
  }

  input CreatePostInput {
    content: String!
    availability: Availability = PUBLIC
  }

  input UpdatePostInput {
    content: String
    availability: Availability
  }

  input CreateCommentInput {
    postId: ID!
    content: String!
    parentId: ID
  }

  input SendMessageInput {
    receiverId: ID!
    content: String!
  }

  type Query {
    me: Me! @auth
    profile(userId: ID!): User! @auth
    feed(pagination: PaginationInput): PostPage! @auth
    myPosts(pagination: PaginationInput): PostPage! @auth
    post(id: ID!): Post! @auth
    postComments(postId: ID!, pagination: PaginationInput): CommentPage! @auth
    searchUsers(q: String!, pagination: PaginationInput): UserPage! @auth
    conversations(pagination: PaginationInput): ConversationPage! @auth
    messages(userId: ID!, pagination: PaginationInput): MessagePage! @auth
    users(pagination: PaginationInput): UserPage! @auth(roles: [ADMIN])
  }

  type Mutation {
    updateProfile(input: UpdateProfileInput!): Me! @auth
    createPost(input: CreatePostInput!): Post! @auth
    updatePost(id: ID!, input: UpdatePostInput!): Post! @auth
    deletePost(id: ID!): Boolean! @auth
    reactPost(postId: ID!, type: ReactType = LIKE): ReactResult! @auth
    createComment(input: CreateCommentInput!): Comment! @auth
    deleteComment(id: ID!): Boolean! @auth
    sendMessage(input: SendMessageInput!): Message! @auth
    markMessagesSeen(userId: ID!): SeenResult! @auth
  }
`
