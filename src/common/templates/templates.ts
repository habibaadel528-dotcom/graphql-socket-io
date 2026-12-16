export const emailTemplate = ({
  title,
  message,
  otp,
  expiresIn = '10 minutes',
}:{
  title:string,
  message:string,
  otp?:number,
  expiresIn?:string
}):string => {
  return `
  <!DOCTYPE html>
  <html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  </head>

  <body style="margin:0; padding:0; background-color:#f5f6f8; font-family:Arial, Helvetica, sans-serif; color:#1f2937;">
    <div style="width:100%; padding:40px 16px; box-sizing:border-box;">
      <div style="max-width:600px; margin:0 auto; background:#ffffff; border-radius:12px; overflow:hidden; box-shadow:0 4px 18px rgba(0, 0, 0, 0.06);">
        <div style="background:#4f46e5; padding:24px; text-align:center;">
          <h1 style="margin:0; color:#ffffff; font-size:22px;">${title}</h1>
        </div>
        <div style="padding:32px 24px; text-align:center;">
          <p style="margin:0 0 24px; font-size:16px; line-height:1.6;">${message}</p>
          ${otp ? `<div style="display:inline-block; padding:14px 28px; font-size:28px; font-weight:bold; letter-spacing:6px; background:#eef2ff; color:#4f46e5; border-radius:8px;">${otp}</div>` : ""}
          <p style="margin:24px 0 0; font-size:13px; color:#6b7280;">This code expires in ${expiresIn}.</p>
        </div>
      </div>
    </div>
  </body>
  </html>
  `
}
