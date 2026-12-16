import {config} from "dotenv";

let envFilePath:string = `.env.${process.env.NODE_ENV}`;
config({path: envFilePath});

  export const port : number = Number(process.env.PORT)!
  export const DB_URI : string = process.env.DB_URI!
  export const ENC_ALGO : string = process.env.ENC_ALGO!
  export const KEY : string = process.env.KEY!
  export const IV_LENGTH : number = Number(process.env.IV_LENGTH)!
  export const USER_REFRESH_SECRET_KEY : string = process.env.USER_REFRESH_SECRET_KEY !
  export const USER_ACCESS_SECRET_KEY : string = process.env.USER_ACCESS_SECRET_KEY !
  export const ADMIN_REFRESH_SECRET_KEY : string = process.env.ADMIN_REFRESH_SECRET_KEY !
  export const ADMIN_ACCESS_SECRET_KEY : string = process.env.ADMIN_ACCESS_SECRET_KEY!
  export const HASH_SALT : number = Number(process.env.HASH_SALT)!
  export const GOOGLE_CLIENT_ID : string = process.env.GOOGLE_CLIENT_ID!
  export const GOOGLE_SECRET : string = process.env.GOOGLE_SECRET!
  export const REDIS_URI : string = process.env.REDIS_URI!
  export const ACCESS_EX : number = Number(process.env.ACCESS_EX)!
  export const REFRESH_EX : number = Number(process.env.REFRESH_EX)!
  export const APP_PASSWORD : string = process.env.APP_PASSWORD!
  export const APP_EMAIL : string = process.env.APP_EMAIL!
  export const MAX_SEND_RETRIES : number = Number(process.env.MAX_SEND_RETRIES)!
  export const MAX_OTP_RETRIES : number = Number(process.env.MAX_OTP_RETRIES)!
  export const origins : string[] = process.env.ORIGINS?.split(",") || []

  export const AWS_REGION : string = process.env.AWS_REGION || "us-east-1"
  export const AWS_ACCESS_KEY_ID : string = process.env.AWS_ACCESS_KEY_ID || ""
  export const AWS_SECRET_ACCESS_KEY : string = process.env.AWS_SECRET_ACCESS_KEY || ""
  export const AWS_BUCKET_NAME : string = process.env.AWS_BUCKET_NAME || ""
  export const AWS_S3_ENDPOINT : string = process.env.AWS_S3_ENDPOINT || ""
  export const APP_NAME : string = process.env.APP_NAME || "social-app"
  export const PRESIGNED_EXPIRES_IN : number = Number(process.env.PRESIGNED_EXPIRES_IN) || 300

  export const FIREBASE_SERVICE_ACCOUNT_PATH : string = process.env.FIREBASE_SERVICE_ACCOUNT_PATH || ""
