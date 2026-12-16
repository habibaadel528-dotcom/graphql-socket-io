import { createTransport } from "nodemailer"
import { APP_EMAIL, APP_PASSWORD } from "../../config/config.service"

let transporter = createTransport({
  service: "gmail",
  auth: {
    user: APP_EMAIL,
    pass: APP_PASSWORD
  }
})

export const sendMail = async ({
  recipients,
  subject,
  attachments,
  html,
  text
}:{
  recipients :{
    to : string,
    cc? : string,
    bcc?:string
  },
  subject:string,
  html?:string,
  attachments?:any,
  text? : string
}) => {
  let info = await transporter.sendMail({
    from: `social media <${APP_EMAIL}>`,
    ...recipients,
    subject ,
    text ,
    html ,
    attachments
  })
  console.log(info.accepted)
}
