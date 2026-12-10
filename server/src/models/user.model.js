

import mongoose from "mongoose";
import bcrypt from "bcrypt";



const userSchema = new mongoose.Schema({
    email: {
        required: [true, "email is required"],
        type: String,
        unique: [true, "Email already exists"],
        trim: true,
        lowercase: true
        //match
    },
    name:{
        type: String,
        required: [true, "Name is required"],
    },
    password: {
        type: String,
        required: [true, "Password is required for creating an account"],
        minlength: [6,"Password must contain atleast 6 characters"],
        select: false
    },
    systemUser: {
        type: Boolean,
        default:false,
        immutable: true,
        select:false
        
    }
},{
    timestamps: true
});



userSchema.pre("save", async function () {
    if(!this.isModified("password")){
        return;
    }

    this.password = await bcrypt.hash(this.password, 10);
    return;
});



userSchema.methods.comparePassword = async function (password){
    return await bcrypt.compare(password, this.password);
};



export const userModel = mongoose.model("user", userSchema);

