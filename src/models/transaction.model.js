import mongoose from "mongoose";


const transactionSchema = new mongoose.Schema({
    fromAccount:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"account",
        required:[true, "transaction must be assosiated with a from account"],
        index:true
    },
    toAccount:{
        type:mongoose.Schema.Types.ObjectId,
        ref:"account",
        required:[true, "transaction must be assosiated with a to account"],
        index:true
    },
    status:{
        type:String,
        enum:{
            values:["PENDING", "COMPLETED", "FAILED", "REVRSED"],
            message:"Status can be either PENDING, COMPLETED, FAILED or REVERSED",
        },
        default:"PENDING"
    },
    amount:{
        type: Number,
        required:[true, "Account is required for creating a transaction"],
        min:[0,"transaction amount should not be negative"]
    },
    idempotencyKey:{
        type:String,
        required : [true, "Idempotency key is required for creating a transaction"],
        index: true,
        unique:true
    }
},{
    timestamps: true
})


const transactionModel = mongoose.model("transaction", transactionSchema);
export default transactionModel;