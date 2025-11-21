require('dotenv').config();
const nodemailer = require('nodemailer');

async function test() {
  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
      }
    });

    const mailOptions = {
      from: `"Test" <${process.env.EMAIL_USER}>`,
     to: "bydivine45@gmail.com",
      subject: "Test Email",
      text: "This is a test email from Nodemailer"
    };

    const info = await transporter.sendMail(mailOptions);
    console.log("Email sent:", info.response);
  } catch (err) {
    console.error("Error:", err);
  }
}

test();
