import { userModel } from "../models/user.model.js";
import jwt from "jsonwebtoken";
import tokenBlackListModel from "../models/blackList.model.js";



export async function authMiddleware(req, res , next){
    const token = req.cookies.token || req.headers.authorization?.split(" ")[1]
    if(!token){
        return res.status(401).json({
            message:"Unauthorized access , token not found!"
        })
    }
    const isBlacklisted = await tokenBlackListModel.findOne({token})

        if(isBlacklisted){
            return res.status(401).json({
                message :"Unauthorized access, Token is invalid "
            })
        }
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await userModel.findById(decoded.userId);//find detail of user from database
        if(!user){
            return res.status(401).json({
                message:"Unauthorized access , user not found!"
            })
        }
        req.user = user//save the deatail of user in req.user
        next()
    } catch (error) {
        return res.status(401).json({
            message:"Unauthorized access , token is invalid!"
        })
        
    }
}


export async function systemUserMiddleware(req, res, next){
    const token = req.cookies.token || req.headers.authorization?.split(" ")[1]
        if(!token){
            return res.status(401).json({
                message:"Unauthorized access, token is missing"
            })
        }

        const isBlacklisted = await tokenBlackListModel.findOne({token})

        if(isBlacklisted){
            return res.status(401).json({
                message :"Unauthorized access, Token is invalid "
            })
        }
         try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        const user = await userModel.findById(decoded.userId).select("+systemUser")
        if(!user || !user.systemUser){
            return res.status(403).json({
                message:"Forbidden access, not a system user"
            })
        }
        req.user = user;
        return next()
    } catch (error) {
        return res.status(401).json({
            message:"Unauthorized access , token is invalid!"
        })
        
    }
}