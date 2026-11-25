import { userModel } from "../models/user.model.js";
import jwt from "jsonwebtoken";



export async function authMiddleware(req, res , next){
    const token = req.cookies.token || req.headers.authorization?.split("")[1]
    if(!token){
        return res.status(401).json({
            message:"Unauthorized access , token not found!"
        })
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await userModel.findById(decoded.userId);//find detail of user from database
        req.user = user//save the deatail of user in req.user
        next()
    } catch (error) {
        return res.status(401).json({
            message:"Unauthorized access , token is invalid!"
        })
        
    }
}