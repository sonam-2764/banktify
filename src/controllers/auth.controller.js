

import { userModel } from "../models/user.model.js";
import jwt from "jsonwebtoken";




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

    res.cookie("token", token)
    res.status(201).json({
        user:{
            _id:user._id,
            email:user.email,
            name:user.name
        }, token
    })
}