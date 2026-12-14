

import { userModel } from "../models/user.model.js";
import jwt from "jsonwebtoken";
import { sendEmail, sendRegisterationEmail,  } from "../services/email.service.js";
import tokenBlackListModel from "../models/blackList.model.js";

function getAuthCookieOptions() {
    const isProduction = process.env.NODE_ENV === "production" || Boolean(process.env.VERCEL);
    return {
        httpOnly: true,
        sameSite: isProduction ? "none" : "lax",
        secure: isProduction,
        maxAge: 3 * 24 * 60 * 60 * 1000,
    };
}



export async function userRegisterController(req, res, next) {
    const {email,password, name} = req.body

    const isExists = await userModel.findOne({
        email: email
    })

    if (isExists) {
        return res.status(422).json({
            message:"Email already Exists",
            status:"Failed"
        })
    }

    const user = await userModel.create({
        email, password, name
    })

    const token = jwt.sign({userId:user._id},process.env.JWT_SECRET, {expiresIn:"3d"})

    await sendRegisterationEmail(user.email, user.name);

    res.cookie("token", token, getAuthCookieOptions())
    return res.status(201).json({
        user:{
            _id:user._id,
            email:user.email,
            name:user.name
        }, token
    })
}





export async function userLoginController(req, res, next){
    const { email, password } = req.body

    const user = await userModel.findOne({ email }).select("+password")

    if (!user){
        return res.status(401).json({
            message: "Email or pasword is invalid"
        })
    }

   const isValidPassword = await user.comparePassword(password)
   if(!isValidPassword){
    return res.status(401).json({
        message:"password is invalid "
    })
   }

   const token = jwt.sign({userId:user._id},process.env.JWT_SECRET, {expiresIn:"3d"})

    await sendEmail(
        user.email,
        "Sign-in Alert — Banktify",
        `Hello ${user.name},\n\nA new sign-in to your Banktify account just occurred.\n\nBest regards,\nThe Banktify Team`,
        `<p>Hello ${user.name},</p><p>A new sign-in to your Banktify account just occurred.</p><p>Best regards,<br>The Banktify Team</p>`
    )

    res.cookie("token", token, getAuthCookieOptions())
    return res.status(200).json({
        user:{
            _id:user._id,
            email:user.email,
            name:user.name
        }, token
    })
}



export async function userLogoutController(req, res){
    const token = req.cookies.token || req.headers.authorization?.split(" ")[1]

    const { maxAge, ...clearOptions } = getAuthCookieOptions()
    res.clearCookie("token", clearOptions)

    if(!token){
        return res.status(200).json({
            message:"User logged out successfully"
        })
    }

    await tokenBlackListModel.updateOne(
        { token },
        { $setOnInsert: { token } },
        { upsert: true }
    )

    return res.status(200).json({
        message : "User logged out successfully"
    })
}