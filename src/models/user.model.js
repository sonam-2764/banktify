import mongoose from "mongoose";

const userSchema = mongoose.Schema({
    email: {
        required: [true, "email is required"],
        type: String,
        unique: [true, "Email already exists"],
        trim: true,
        lowercase: true
        //match
    },
    
})