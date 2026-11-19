import { configDotenv } from 'dotenv';
import nodemailer from 'nodemailer';
//transporter communicates with smtp server
const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    type: 'OAuth2',
    user: process.env.EMAIL_USER,
    clientId: process.env.CLIENT_ID,
    clientSecret: process.env.CLIENT_SECRET,
    refreshToken: process.env.REFRESH_TOKEN,
  },
});

// Verify the connection configuration
transporter.verify((error, success) => {
  if (error) {
    console.error('Error connecting to email server:', error);
  } else {
    console.log('Email server is ready to send messages');
  }
});

// Function to send email
export const sendEmail = async (to, subject, text, html) => {
  try {
    const info = await transporter.sendMail({
      from: `"Banktify" <${process.env.EMAIL_USER}>`, // sender address
      to, // list of receivers
      subject, // Subject line
      text, // plain text body
      html, // html body
    });

    console.log('Message sent: %s', info.messageId);
    console.log('Preview URL: %s', nodemailer.getTestMessageUrl(info));
  } catch (error) {
    console.error('Error sending email:', error);
  }
};



export async function sendRegisterationEmail(userEmail,name) {
    const subject = 'Welcome to Banktify';
    const text = `Hello ${name}, \n Thank you for registering at Banktify.
    We're excited to have you on board! \n \n Best regards,\n The Banktify Team`;    
    const html = `<p>Hello ${name},</p><p> Thank you for registering at Banktify.
    We're excited to have you on board!</p><p> Best regards,<br> The Banktify Team</p>`; 
    
    await sendEmail(userEmail, subject, text, html);
}


