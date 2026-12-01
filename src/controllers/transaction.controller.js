import { transactionModel } from "../models/transaction.model.js";
import ledgerModel from "../models/ledger.model.js";
import { request } from "express";
import {accountModel} from "../models/account.model.js"
// import {
//     sendRegisterationEmail,
//     sendTransactionEmail,
//     sendTransactionFailureEmail,
// } from "../services/email.service.js";
import mongoose from "mongoose";
import * as emailService from "../services/email.service.js";







//create new transaction
// the 10 step transfer flow:
// 1.validate request
// 2. validate idempotency Key(checks same payment 2 baar nhi ho jaye)
// 3.check account status
// 4.derieve sender balance from ledger
// 5. create transaction[pending]
// 6. create debit ledger entry
// 7. create credit ledger entry
// 8. mark transaction complete
// 9. commit mongodb session
//10.send email notification



async function createTransaction ( req, res){
    const {fromAccount, toAccount, amount, idempotencyKey} = req.body;
    if(!fromAccount || !toAccount || !amount || !idempotencyKey){
       return res.status(400).json({
            message:"fromAccount,toAccount, amount, idempotencyKey are required"
        })
    }

   //VALIDATE REQUEST

    const fromUserAccount = await accountModel.findOne({
            _id: fromAccount
    })


    const toUserAccount = await accountModel.findOne({
        _id:toAccount
    })

    if(!fromUserAccount || !toUserAccount){
        return res.status(400).json({
            message: "Invalid fromAccount or toAccount"
        })
    }








    //VALIDATE IDEMPOTENCY KEY
    const isTransactionAlreadyExists = await transactionModel.findOne({
        idempotencyKey : idempotencyKey
    })


    if(isTransactionAlreadyExists){
        if(isTransactionAlreadyExists.status === "COMPLETED"){
            return res.status(200).json({
                message: "Transaction already processed",
                transaction : isTransactionAlreadyExists
            })
        }
        if(isTransactionAlreadyExists.status === "PENDING"){
           return res.status(200).json({
                message:"Transaction is still procesing"
            })
        }

        if(isTransactionAlreadyExists.status === "FAILED"){
            return res.status(500).json({
                message:"Transaction failed, please try again later"
            })
        }

        if(isTransactionAlreadyExists.status === "REVERSED"){
            return res.status(500).json({
                message:"Transaction was reversed, please retry"
            })
        }
    }









    //CHECCK ACCOUNT STATUS 
    if(fromUserAccount.status !== "ACTIVE" || toUserAccount.status !== "ACTIVE"){
            return res.status(400).json({
                message: "Both fromAccount and toAccount must be ACTIVE to process transaction"
            })
    }








    //DERIEVE SENDER BALANCE FROM LEDGER
    const balance = await fromUserAccount.getBalance()

    if(balance < amount){
        return res.status(400).json({
            message: `Insufficient balance in fromAccount . Current balanceis ${balance}. Requesed amount is ${amount}`
        })
    }











    //CREATE TRANSACTION 
    const session = await mongoose.startSession()
    session.startTransaction()

    const transaction = await transactionModel.create({
        fromAccount,
        toAccount,
        amount,
        idempotencyKey,
        status:"PENDING"
    },{session})


    //ledger entries
    const debitLedgerEntry = await ledgerModel.create({
        account: fromAccount,
        amount: amount,
        transaction: transaction._id,
        type:"DEBIT"
    },{session 
    })
    const creditLedgerEntry = await ledgerModel.create({
        account: toAccount,
        amount: amount,
        transaction: transaction._id,
        type:"CREDIT"
    },{session})

    //mark transaction complete
    transaction.status = "COMPLETED"
    await transaction.save({session })



    await session.commitTransaction()
    session.endSession()
 //we did it(start session and end session) so that either step 5 to 8 gets executed or none gets executed











    //SENDING EMAIL NOTIFICATION
    await emailService.sendTransactionEmail(req.user.email, req.user.name, amount, toAccount)
     return res.status(201).json({
        message:"transaction completed successfully",
        transaction : transaction
     })

}

export async function createInitialFundsTransaction(req, res){
    const {toAccount, amount,idempotencyKey} = req.body;
    if(!toAccount || !amount || !idempotencyKey){
        return res.status(400).json({
            message: "toAccount, amount and idempotencyKey are required"
        })
    }

    const toUserAccount = await accountModel.findOne({
        _id: toAccount,

    })
    if(!toUserAccount){
        return res.status(400).json({
            message:"invalid toAccount"
        })
    }


    const fromUserAccount = await accountModel.findOne({
        systemUser: true,
        user: req.user._id
    })

    if(!fromUserAccount){
        return res.status(400).json({
            message: "System user account not found"
        })
    }



    const session = await mongoose.startSession()
    session.startTransaction()

    const transaction = await transactionModel.create({
        fromAccount: fromUserAccount._id,
        toAccount,
        amount,
        idempotencyKey,
        status:"PENDING"
    },{session })



    const debitLedgerEntry = await ledgerModel.create({
        account: fromUserAccount._id,
        amount: amount,
        transaction: transaction._id,
        type: "DEBIT"
    }, {session })



    const creditLedgerEntry = await ledgerModel.create({
        account: toAccount._id,
        amount: amount,
        transaction: transaction._id,
        type: "CREDIT"
    }, {session })


    transaction.status = "COMPLETED"
    await transaction.save({ session })

    await session.commitTransaction()
    session.endSession()


    return res.status(201).json({
        message: "Initial funds transaction completed successfully",
        transaction: transaction
    })
}

export default createTransaction;