import { userModel } from "../models/user.model";
import jwt from "jsonwebtoken";




export async function userRegisterController(req,res){
    const {email,password, name} = req.body

    const isExists = await userModel.findOne({
        email:email
    })
    if(isExists){
        return res.status(422).json({
            message:"Email already Exists",
            status:"Failed"
        })
    }

    const user = await userModel.create({
        email, password, name
    })




    const token = jwt.sign({userId:user._id},process.env.JWT_SECRET, {expiresIn:"3d"})
}